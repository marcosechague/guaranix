import { accessCardNumberSchema, formatTimeIn, t } from '@guaranix/shared';
import { Badge, Button, Eyebrow, FormMessage, TextField, useToast } from '@guaranix/ui';
import { errorText, useBoxClock } from '@guaranix/ui/data';
import { useState } from 'react';
import { useMemberAccess, useSaveMemberAccess, useUnknownCards } from '../../api/access';

/**
 * The member's card for the turnstiles. Typing the number works; tapping the
 * card on a turnstile and picking it from "recién pasadas" avoids typos.
 */
export function MemberAccessSection({ memberId }: { memberId: string }) {
  const { timeZone } = useBoxClock();
  const access = useMemberAccess(memberId);
  const save = useSaveMemberAccess(memberId);
  const toast = useToast();
  const [draft, setDraft] = useState<string | null>(null);
  const card = draft ?? access.data?.cardNumber ?? '';
  const tapped = useUnknownCards(draft !== null || !access.data?.cardNumber);
  const parsed = card.trim() === '' ? null : accessCardNumberSchema.safeParse(card);

  const submit = (cardNumber: string | null) =>
    save.mutate(
      { cardNumber },
      {
        onSuccess: () => {
          setDraft(null);
          toast.show(t('admin.memberAccess.saved'));
        },
      },
    );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <Eyebrow>{t('admin.memberAccess.title')}</Eyebrow>
        {access.data?.pin ? (
          <Badge tone="outline">
            {t('admin.memberAccess.pin', { pin: String(access.data.pin) })}
          </Badge>
        ) : null}
      </div>
      <p className="text-sm text-text-secondary">{t('admin.memberAccess.hint')}</p>
      <form
        className="flex flex-wrap items-end gap-3"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (parsed?.success) submit(parsed.data);
        }}
      >
        <TextField
          className="min-w-48 flex-1"
          label={t('admin.memberAccess.card')}
          hint={t('admin.memberAccess.cardHint')}
          inputMode="numeric"
          autoComplete="off"
          value={card}
          error={parsed && !parsed.success ? t('errors.invalid_input') : undefined}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" disabled={!parsed?.success || save.isPending}>
          {t('admin.memberAccess.save')}
        </Button>
      </form>
      {(tapped.data ?? []).length > 0 ? (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-text-soft">
            {t('admin.memberAccess.justTapped')}
          </span>
          <div className="flex flex-wrap gap-2">
            {(tapped.data ?? []).map((tap) => (
              <Button
                key={tap.cardNumber}
                variant="secondary"
                onClick={() => setDraft(tap.cardNumber)}
                aria-label={t('admin.memberAccess.useCard', { card: tap.cardNumber })}
              >
                <span className="tabular-nums">{tap.cardNumber}</span>
                <span className="text-xs text-text-secondary">
                  {t('admin.memberAccess.tappedAt', {
                    door: tap.doorName,
                    time: formatTimeIn(timeZone, tap.occurredAt),
                  })}
                </span>
              </Button>
            ))}
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {access.data?.cardNumber ? (
          <Button variant="ghost" disabled={save.isPending} onClick={() => submit(null)}>
            {t('admin.memberAccess.removeCard')}
          </Button>
        ) : null}
        {access.data && access.data.pin === null ? (
          <Button variant="ghost" disabled={save.isPending} onClick={() => submit(null)}>
            {t('admin.memberAccess.createPin')}
          </Button>
        ) : null}
      </div>
      {save.isError ? <FormMessage tone="error">{errorText(save.error)}</FormMessage> : null}
    </section>
  );
}
