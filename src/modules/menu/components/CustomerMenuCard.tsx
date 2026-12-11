import { Clock, Sparkles } from 'lucide-react';
import { StatusPill } from '../../../components/ui';
import { isSafeHttpUrl } from '../../../core/utils/validators';
import type { MenuItemDto } from '../../../types/canteens';
import { formatInr, getVegLabel, getVegTone, resolveVegType } from '../../canteen-admin/utils';

interface CustomerMenuCardProps {
  item: MenuItemDto;
}

/**
 * Read-only customer-facing menu card displaying item metadata, dietary tag,
 * optional 2-line short description, pricing, and live availability.
 */
export function CustomerMenuCard({ item }: CustomerMenuCardProps) {
  const vegType = resolveVegType(item);
  const shortDesc = (item.short_description ?? '').trim();
  const hasImage = isSafeHttpUrl(item.image_url);

  return (
    <article
      className={`flex h-full flex-col overflow-hidden rounded-xl border bg-white shadow-xs transition-colors ${
        item.is_sold_out
          ? 'border-slate-200 bg-slate-50/70 opacity-85'
          : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      {hasImage && (
        <div className="h-40 w-full overflow-hidden border-b border-slate-100 bg-slate-100">
          <img
            src={item.image_url!}
            alt={item.name}
            loading="lazy"
            className={`h-full w-full object-cover ${item.is_sold_out ? 'grayscale' : ''}`}
          />
        </div>
      )}

      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusPill label={getVegLabel(vegType)} tone={getVegTone(vegType)} />
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {item.category}
            </span>
          </div>

          {item.is_special && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {item.special_tag || 'Special'}
            </span>
          )}
        </div>

        <h3 className="mt-2.5 text-base font-semibold tracking-tight text-slate-900">
          {item.name}
        </h3>

        {shortDesc && (
          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-slate-600">{shortDesc}</p>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex items-baseline gap-2.5 tabular-nums">
            <span className="text-base font-bold text-slate-900">{formatInr(item.price)}</span>
            {typeof item.prep_time_minutes === 'number' && item.prep_time_minutes > 0 && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {item.prep_time_minutes}m
              </span>
            )}
          </div>

          <StatusPill
            label={item.is_sold_out ? 'Sold Out' : 'Available'}
            tone={item.is_sold_out ? 'rose' : 'emerald'}
          />
        </div>
      </div>
    </article>
  );
}
