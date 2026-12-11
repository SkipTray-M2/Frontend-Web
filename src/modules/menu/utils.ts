import type { MenuItemDto } from '../../types/canteens';

export interface CustomerMenuFilterCriteria {
  query: string;
  category: string;
  availableOnly: boolean;
}

/**
 * Filters menu items for customer browsing by search query (name, category,
 * and short_description), selected category, and optional availability-only mode.
 */
export function filterCustomerMenuItems(
  items: MenuItemDto[],
  criteria: CustomerMenuFilterCriteria,
): MenuItemDto[] {
  const q = criteria.query.trim().toLowerCase();
  return items.filter((item) => {
    if (criteria.category && item.category !== criteria.category) return false;
    if (criteria.availableOnly && item.is_sold_out) return false;
    if (!q) return true;
    const shortDesc = (item.short_description ?? '').toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      shortDesc.includes(q)
    );
  });
}
