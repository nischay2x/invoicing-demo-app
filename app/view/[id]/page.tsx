import { prisma } from "@/lib/prisma";
import { formatDate, formatCurrency } from "@/lib/utils";
import { compare, hash } from "bcryptjs";
import { notFound } from "next/navigation";

export const revalidate = 60; // Revalidate every 60 seconds (ISG)

export default async function InvoiceViewPage({ params, searchParams }: { params: Promise<{ id: string }>, searchParams: Promise<{ token: string }> }) {

    const token = (await searchParams).token;
    if(!token) {
        notFound();
    }
    
    const isTokenValid = await compare((await params).id, token);
    if(!isTokenValid) {
        notFound();
    }

    const invoice = await prisma.invoice.findUnique({
		where: { invoiceNumber: (await params).id },
		include: {
			client: true,
            items: true,
		},
	});

	if (!invoice) {
		notFound();
	}

	return (
		<div className="min-h-screen flex items-center justify-center bg-gray-50">
			<div className="w-full max-w-2xl bg-white rounded shadow p-8">
				<h1 className="text-3xl font-bold mb-2 text-blue-700">Invoice #{invoice.invoiceNumber}</h1>
				<div className="mb-6 text-gray-600">Issued: {formatDate(invoice.createdAt)}</div>
				<div className="mb-8">
					<div className="font-semibold text-lg">Billed To:</div>
					<div className="text-gray-800">{invoice.client.name}</div>
					<div className="text-gray-600">{invoice.client.email}</div>
					{invoice.client.address && (
						<div className="text-gray-600">{invoice.client.address}</div>
					)}
				</div>
				<div className="mb-8">
					<div className="font-semibold text-lg mb-2">Line Items</div>
					<table className="w-full text-sm border">
						<thead>
							<tr className="bg-gray-100">
								<th className="p-2 text-left">Description</th>
								<th className="p-2 text-right">Qty</th>
								<th className="p-2 text-right">Unit Price</th>
								<th className="p-2 text-right">Amount</th>
							</tr>
						</thead>
						<tbody>
							{invoice.items.map((item: any, idx: number) => (
								<tr key={idx}>
									<td className="p-2">{item.description}</td>
									<td className="p-2 text-right">{item.quantity}</td>
									<td className="p-2 text-right">{formatCurrency(Number(item.unitPrice))}</td>
									<td className="p-2 text-right">{formatCurrency(Number(item.quantity) * Number(item.unitPrice))}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<div className="flex flex-col gap-2 max-w-xs ml-auto">
					<div className="flex justify-between text-sm">
						<span className="text-gray-600">Subtotal:</span>
						<span className="font-medium">{formatCurrency(Number(invoice.subtotal))}</span>
					</div>
					{Number(invoice.tax) > 0 && (
						<div className="flex justify-between text-sm">
							<span className="text-gray-600">Tax:</span>
							<span className="font-medium">{formatCurrency(Number(invoice.tax))}</span>
						</div>
					)}
					<div className="border-t border-gray-300 pt-2">
						<div className="flex justify-between text-lg font-bold">
							<span>Total:</span>
							<span className="text-blue-700">{formatCurrency(Number(invoice.total))}</span>
						</div>
					</div>
				</div>
				{invoice.notes && (
					<div className="mt-8 text-gray-700">
						<div className="font-semibold mb-1">Notes</div>
						<div>{invoice.notes}</div>
					</div>
				)}
				<div className="mt-8 text-right text-sm text-gray-400">
					&copy; {new Date().getFullYear()} Not QuickBooks
				</div>
			</div>
		</div>
	);
}
