import { prisma } from '@/lib/prisma';
import { redis, RedisHelper } from '@/lib/redis';
import { logger } from '@/lib/logger';
import { generateInvoicePDF } from '@/services/pdf.service';

class PDFWorker {
  private isRunning = false;
  private pollInterval = 2000; // 2 seconds

  async start() {
    this.isRunning = true;
    logger.info('PDF Worker started');

    // Graceful shutdown
    process.on('SIGTERM', () => this.stop());
    process.on('SIGINT', () => this.stop());

    // Start polling
    await this.poll();
  }

  async stop() {
    logger.info('PDF Worker stopping...');
    this.isRunning = false;
    await prisma.$disconnect();
    await redis.quit();
    process.exit(0);
  }

  async poll() {
    while (this.isRunning) {
      try {
        await this.processNextJob();
        await this.sleep(this.pollInterval);
      } catch (error) {
        logger.error('Error in worker poll loop:', error);
        await this.sleep(5000); // Wait longer on error
      }
    }
  }

  async processNextJob() {
    try {
      // Dequeue job from Redis
      const job = await RedisHelper.dequeuePdfJob();

      if (!job) {
        // No jobs in queue
        return;
      }

      const { invoiceId, userId } = job;

      logger.info(`Processing PDF job for invoice: ${invoiceId}`);

      // Update status to processing
      await RedisHelper.setPdfJobStatus(invoiceId, 'processing');

      // Generate PDF
      const pdfUrl = await generateInvoicePDF(invoiceId);

      // Update invoice record
      await prisma.invoice.update({
        where: { id: invoiceId },
        data: {
          pdfUrl,
          pdfGeneratedAt: new Date(),
        },
      });

      // Update status to completed
      await RedisHelper.completePdfJob(invoiceId);

      logger.info(`PDF generated successfully for invoice: ${invoiceId}`);
    } catch (error: any) {
      logger.error('Error processing PDF job:', error);

      // Update status to failed
      if (error.invoiceId) {
        await RedisHelper.setPdfJobStatus(error.invoiceId, 'failed');
      }
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// Start worker
const worker = new PDFWorker();
worker.start();