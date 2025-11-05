import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";
import {
  updateInvoiceSchema,
  type UpdateInvoiceInput,
} from "@/lib/validations";
import {
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ValidationError,
  handleApiError,
} from "@/lib/errors";
import { RedisHelper } from "@/lib/redis";
import { calculateInvoiceTotals } from "@/lib/utils";
import { Decimal } from "@prisma/client/runtime/library";
import { generateInvoicePDF } from "@/services/pdf.service";
import { hash } from "bcryptjs";

interface RouteParams {
  params: Promise<{
    id: string;
    action: string;
  }>;
}

/**
 * Helper function to check invoice ownership
 */
export async function verifyInvoiceOwnership(
  invoiceId: string,
  userId: string
) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    select: { id: true, userId: true, invoiceNumber: true },
  });

  if (!invoice) {
    throw new NotFoundError("Invoice");
  }

  if (invoice.userId !== userId) {
    throw new AuthorizationError("You do not have access to this invoice");
  }

  return invoice;
}

/**
 * PUT /api/invoices/[id]/[action]
 * Update a single invoice by ID with the specified action
 */
export async function PUT(req: NextRequest, { params }: RouteParams) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const { id, action } = await params;

  try {
    const verifiedInvoice = await verifyInvoiceOwnership(id, userId);
    const cacheKey = `invoice:${id}`;

    switch (action) {
      case "send":
        {
          // Update invoice status
          const updatedInvoice = await prisma.invoice.update({
            where: { id },
            data: { status: "SENT" },
          });

          // Send email to client
          // await sendInvoiceEmail(updatedInvoice);

          logger.info(
            `Invoice marked as SENT: ${id} by user: ${session.user.id}`
          );

          // Invalidate cache
          await RedisHelper.invalidateCache(cacheKey);

          return NextResponse.json({
            message: "Invoice marked as SENT successfully",
            data: updatedInvoice,
          });
        }
        break;
      case "paid": {
        // Update invoice status
        const updatedInvoice = await prisma.invoice.update({
          where: { id },
          data: { status: "PAID" },
        });

        // Send email to client
        // await sendInvoiceEmail(updatedInvoice);

        logger.info(
          `Invoice marked as PAID: ${id} by user: ${session.user.id}`
        );

        // Invalidate cache
        await RedisHelper.invalidateCache(cacheKey);

        return NextResponse.json({
          message: "Invoice marked as PAID successfully",
          data: updatedInvoice,
        });
        break;
      }
      case "mail": {
        const viewToken = await hash(verifiedInvoice.invoiceNumber, 10)
        const viewUrl = `${process.env.NEXTAUTH_URL}/view/${verifiedInvoice.invoiceNumber}?token=${encodeURIComponent(viewToken)}`;
        // Send invoice email
        // await sendInvoiceEmail(updatedInvoice);

        logger.info(`Invoice email sent: ${id} by user: ${session.user.id}`);

        return NextResponse.json({
          message: "Invoice email sent successfully",
          url: viewUrl,
        });
      }
      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (error) {
    logger.error("Error performing action on invoice:", error);
    const { status, message, details } = handleApiError(error);
    return NextResponse.json({ error: message, details }, { status });
  }
}

/**
 * GET /api/invoices/[id]/[action]
 * Placeholder for future GET actions on a single invoice by ID
 */

export async function GET(req: NextRequest, { params }: RouteParams) {
  const session = await getServerSession(authOptions);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id, action } = await params;

  try {
    switch (action) {
      case "pdf": {
        const invoice = await prisma.invoice.findUnique({
          where: { id },
          select: {
            id: true,
            userId: true,
            invoiceNumber: true,
            status: true,
            pdfUrl: true,
          },
        });

        if (!invoice) {
          throw new NotFoundError("Invoice");
        }

        if (invoice.userId !== session.user.id) {
          throw new AuthorizationError(
            "You do not have access to this invoice"
          );
        }

        // check if PDF already exists
        if (invoice.pdfUrl) {
          return NextResponse.json({
            status: "completed",
            pdfUrl: invoice.pdfUrl,
          });
        }

        // Check if PDF generation is already in progress
        const existingStatus = await RedisHelper.getPdfJobStatus(id);
        if (existingStatus === "processing") {
          return NextResponse.json({
            message:
              "PDF generation already in progress, please check back later.",
            status: "processing",
          });
        }

        // Check if PDF generation is already queued
        const queuedStatus = await RedisHelper.getPdfJobStatus(id);
        if (queuedStatus === "queued") {
          return NextResponse.json({
            message:
              "PDF generation is already queued, please check back later.",
            status: "queued",
          });
        }

        // Enqueue PDF generation job
        await RedisHelper.enqueuePdfJob(id, {
          userId: session.user.id,
          invoiceNumber: invoice.invoiceNumber,
        });

        // Set initial status
        await RedisHelper.setPdfJobStatus(id, "queued");

        logger.info(`PDF generation queued for invoice: ${id}`);

        // setImmediate(async () => {
        //   try {
        //     // Dequeue job from Redis
        //     const job = await RedisHelper.dequeuePdfJob();

        //     if (!job) {
        //       // No jobs in queue
        //       return;
        //     }

        //     const { invoiceId, userId } = job;

        //     logger.info(`Processing PDF job for invoice: ${invoiceId}`);

        //     // Update status to processing
        //     await RedisHelper.setPdfJobStatus(invoiceId, "processing");

        //     // Generate PDF
        //     const pdfUrl = await generateInvoicePDF(invoiceId);

        //     // Update invoice record
        //     await prisma.invoice.update({
        //       where: { id: invoiceId },
        //       data: {
        //         pdfUrl,
        //         pdfGeneratedAt: new Date(),
        //       },
        //     });

        //     // Update status to completed
        //     await RedisHelper.setPdfJobStatus(invoiceId, "completed");

        //     logger.info(`PDF generated successfully for invoice: ${invoiceId}`);
        //   } catch (error: any) {
        //     logger.error("Error processing PDF job:", error);

        //     // Update status to failed
        //     if (error.invoiceId) {
        //       await RedisHelper.setPdfJobStatus(error.invoiceId, "failed");
        //     }
        //   }
        // });

        return NextResponse.json({
          message: "PDF generation started, please check back later.",
          status: "queued",
          invoiceId: id,
        });
      }

      default:
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
  } catch (error) {
    logger.error("Error performing action on invoice:", error);
    const { status, message, details } = handleApiError(error);
    return NextResponse.json({ error: message, details }, { status });
  }
}
