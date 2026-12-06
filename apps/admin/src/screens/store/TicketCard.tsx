import { STORE_PAYMENT_METHODS, formatGuarani, storeSaleSchema, t } from '@guaranix/shared';
import type { StorePaymentMethod } from '@guaranix/shared/domain';
import {
  Button,
  Card,
  FormMessage,
  SegmentedControl,
  SelectField,
  TextField,
  classNames,
  useToast,
} from '@guaranix/ui';
import { errorText } from '@guaranix/ui/data';
import { useState } from 'react';
import { useMembers } from '../../api/queries';
import { useCreateStoreSale } from '../../api/store';
import { type TicketLine, ticketTotal } from './ticket';

export interface TicketCardProps {
  lines: readonly TicketLine[];
  onClear: () => void;
  className?: string;
}

const METHOD_OPTIONS = STORE_PAYMENT_METHODS.map((value) => ({
  value,
  label: t(`admin.store.methods.${value}`),
}));

/** What is being sold, to whom and how it is paid. */
export function TicketCard({ lines, onClear, className }: TicketCardProps) {
  const members = useMembers('', 'active');
  const sell = useCreateStoreSale();
  const toast = useToast();
  const [memberId, setMemberId] = useState('');
  const [method, setMethod] = useState<StorePaymentMethod>('cash');
  const [reference, setReference] = useState('');
  const total = ticketTotal(lines);
  const needsMember = method === 'member_charge' && !memberId;

  const submit = () => {
    const parsed = storeSaleSchema.safeParse({
      memberId: memberId || null,
      paymentMethod: method,
      reference: method === 'bank_transfer' && reference.trim() ? reference.trim() : null,
      items: lines.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
    });
    if (!parsed.success) return;
    sell.mutate(parsed.data, {
      onSuccess: (sale) => {
        toast.show(t('admin.store.sold', { amount: formatGuarani(sale.totalGs) }), 'success');
        onClear();
        setMemberId('');
        setReference('');
        setMethod('cash');
      },
    });
  };

  return (
    <Card className={classNames('flex flex-col', className)}>
      <h2 className="font-display text-lg font-bold">{t('admin.store.sellTitle')}</h2>
      {lines.length === 0 ? (
        <p className="text-sm text-text-secondary">{t('admin.store.ticketEmpty')}</p>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {lines.map(({ product, quantity }) => (
            <li key={product.id} className="flex justify-between gap-3">
              <span>
                {quantity} × {product.name}
              </span>
              <span className="tabular-nums">{formatGuarani(quantity * product.priceGs)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-baseline justify-between border-t border-divider pt-3">
        <span className="font-semibold">{t('admin.store.total')}</span>
        <span className="font-display text-2xl font-bold tabular-nums">{formatGuarani(total)}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-text-soft">{t('admin.store.paymentMethod')}</span>
        <SegmentedControl
          label={t('admin.store.paymentMethod')}
          value={method}
          onChange={setMethod}
          options={METHOD_OPTIONS}
        />
      </div>
      <SelectField
        label={
          method === 'member_charge' ? t('admin.store.member') : t('admin.store.memberOptional')
        }
        value={memberId}
        onChange={(event) => setMemberId(event.target.value)}
      >
        <option value="">{t('admin.store.noMember')}</option>
        {(members.data ?? []).map((member) => (
          <option key={member.id} value={member.id}>
            {member.firstName} {member.lastName}
          </option>
        ))}
      </SelectField>
      {method === 'bank_transfer' ? (
        <TextField
          label={t('admin.store.reference')}
          value={reference}
          onChange={(event) => setReference(event.target.value)}
        />
      ) : null}
      {method === 'member_charge' ? (
        <p className="text-sm text-text-secondary">
          {needsMember
            ? t('admin.store.memberChargeNeedsMember')
            : t('admin.store.memberChargeHint')}
        </p>
      ) : null}
      {sell.isError ? <FormMessage tone="error">{errorText(sell.error)}</FormMessage> : null}
      <div className="flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
        <Button
          className="flex-1"
          disabled={lines.length === 0 || needsMember || sell.isPending}
          onClick={submit}
        >
          {t('admin.store.confirm')}
        </Button>
        {lines.length > 0 ? (
          <Button variant="secondary" onClick={onClear}>
            {t('admin.store.clear')}
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
