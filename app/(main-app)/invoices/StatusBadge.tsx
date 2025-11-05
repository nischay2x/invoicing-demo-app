import { cn } from '@/lib/utils';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export default function StatusBadge({ status, className }: StatusBadgeProps) {
  const statusConfig: Record<
    string,
    { label: string; color: string; bgColor: string }
  > = {
    DRAFT: {
      label: 'Draft',
      color: 'text-gray-700',
      bgColor: 'bg-gray-100',
    },
    SENT: {
      label: 'Sent',
      color: 'text-blue-700',
      bgColor: 'bg-blue-100',
    },
    PAID: {
      label: 'Paid',
      color: 'text-green-700',
      bgColor: 'bg-green-100',
    },
    OVERDUE: {
      label: 'Overdue',
      color: 'text-red-700',
      bgColor: 'bg-red-100',
    },
    CANCELLED: {
      label: 'Cancelled',
      color: 'text-gray-700',
      bgColor: 'bg-gray-200',
    },
  };

  const config = statusConfig[status] || statusConfig.DRAFT;

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
        config.bgColor,
        config.color,
        className
      )}
    >
      {config.label}
    </span>
  );
}