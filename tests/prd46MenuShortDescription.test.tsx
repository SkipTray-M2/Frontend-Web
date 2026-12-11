import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  createCanteenMenuItem,
  deleteCanteenMenuItem,
  listCanteenMenuItems,
  listCanteens,
  normalizeMenuItem,
  updateCanteenMenuItem,
  updateMenuItemSpecial,
} from '../src/api/canteensApi';
import { ToastProvider } from '../src/components/ui';
import { AppApiError } from '../src/core/api';
import {
  canAccessCustomerMenu,
  getAuthAdapter,
  getHomePathForRole,
  isCustomerMenuPath,
  isRestrictedWebRole,
  isWebPortalRole,
  MENU_ALLOWED_ROLES,
  RESTRICTED_WEB_ROLES,
} from '../src/core/auth';
import { MenuItemModal } from '../src/modules/canteen-admin/components/MenuItemModal';
import {
  buildMenuItemPayload,
  MENU_SHORT_DESCRIPTION_MAX_LENGTH,
  validateShortDescription,
} from '../src/modules/canteen-admin/utils';
import { CustomerMenuCard } from '../src/modules/menu/components/CustomerMenuCard';
import { filterCustomerMenuItems } from '../src/modules/menu/utils';
import type { MenuItemDto } from '../src/types/canteens';

const CANTEEN_ID = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc1';

function makeMenuItem(overrides: Partial<MenuItemDto> = {}): MenuItemDto {
  return {
    id: 'item-1',
    canteen_id: CANTEEN_ID,
    name: 'Masala Dosa',
    short_description: 'Crisp rice crepe with spiced potato filling.',
    category: 'South Indian',
    price: 55,
    veg_non_veg: 'VEG',
    is_veg: true,
    prep_time_minutes: 10,
    is_sold_out: false,
    is_special: false,
    special_tag: null,
    special_expires_at: null,
    ...overrides,
  };
}

describe('PRD 46 — Admin MenuItemModal short_description behavior', () => {
  it('omits short_description on POST when blank and includes trimmed value when provided', () => {
    const withDesc = buildMenuItemPayload({
      name: 'Idli Vada',
      category: 'South Indian',
      price: 45,
      vegNonVeg: 'VEG',
      prepTimeMinutes: 8,
      gstRatePercent: null,
      hsnCode: '',
      invProductId: '',
      isSoldOut: false,
      shortDescription: '  Steamed rice cakes with crispy vada  ',
      existingItem: null,
    });
    assert.equal(withDesc.short_description, 'Steamed rice cakes with crispy vada');

    const withoutDesc = buildMenuItemPayload({
      name: 'Plain Rice',
      category: 'Meals',
      price: 40,
      vegNonVeg: 'VEG',
      prepTimeMinutes: 5,
      gstRatePercent: null,
      hsnCode: '',
      invProductId: '',
      isSoldOut: false,
      shortDescription: '   ',
      existingItem: null,
    });
    assert.equal('short_description' in withoutDesc, false);
  });

  it('omits unchanged short_description on PATCH, sends string when modified, and sends null when cleared', () => {
    const existing = makeMenuItem({ short_description: 'Original crisp dosa' });

    const unchanged = buildMenuItemPayload({
      name: existing.name,
      category: existing.category,
      price: 60,
      vegNonVeg: 'VEG',
      prepTimeMinutes: 10,
      gstRatePercent: null,
      hsnCode: '',
      invProductId: '',
      isSoldOut: false,
      shortDescription: 'Original crisp dosa',
      existingItem: existing,
    });
    assert.equal('short_description' in unchanged, false);

    const updated = buildMenuItemPayload({
      name: existing.name,
      category: existing.category,
      price: 60,
      vegNonVeg: 'VEG',
      prepTimeMinutes: 10,
      gstRatePercent: null,
      hsnCode: '',
      invProductId: '',
      isSoldOut: false,
      shortDescription: '  Updated with ghee roast  ',
      existingItem: existing,
    });
    assert.equal(updated.short_description, 'Updated with ghee roast');

    const cleared = buildMenuItemPayload({
      name: existing.name,
      category: existing.category,
      price: 60,
      vegNonVeg: 'VEG',
      prepTimeMinutes: 10,
      gstRatePercent: null,
      hsnCode: '',
      invProductId: '',
      isSoldOut: false,
      shortDescription: '   ',
      existingItem: existing,
    });
    assert.equal(cleared.short_description, null);
  });

  it('enforces the 300-character limit and renders Edit modal pre-filled with Short Description', () => {
    assert.equal(MENU_SHORT_DESCRIPTION_MAX_LENGTH, 300);
    assert.equal(validateShortDescription('a'.repeat(300)), null);
    assert.match(validateShortDescription('a'.repeat(301)) ?? '', /300 characters/);

    const existing = makeMenuItem({ short_description: 'Served hot with sambar' });
    const html = renderToStaticMarkup(
      <ToastProvider>
        <MenuItemModal
          open
          canteenId={CANTEEN_ID}
          item={existing}
          inventoryProducts={[]}
          existingCategories={['South Indian']}
          onClose={() => {}}
          onSaved={() => {}}
        />
      </ToastProvider>,
    );

    assert.match(html, /Short Description/);
    assert.match(html, /Enter a short description for this menu item\.\.\./);
    assert.match(html, /maxLength="300"/);
    assert.match(html, /Served hot with sambar/);
  });
});

describe('PRD 46 — Customer Web Menu cards, filtering & role permissions', () => {
  it('renders populated short_description with 2-line clamp, price, image, and availability', () => {
    const html = renderToStaticMarkup(
      <CustomerMenuCard
        item={makeMenuItem({
          short_description: 'Golden crisp crepe with potato masala and coconut chutney.',
          image_url: 'https://cdn.example.com/dosa.jpg',
          is_special: true,
          special_tag: 'Fresh Batch',
        })}
      />,
    );

    assert.match(html, /Masala Dosa/);
    assert.match(html, /line-clamp-2/);
    assert.match(html, /Golden crisp crepe with potato masala and coconut chutney\./);
    assert.match(html, /https:\/\/cdn\.example\.com\/dosa\.jpg/);
    assert.match(html, /₹55/);
    assert.match(html, /Available/);
    assert.doesNotMatch(html, /Delete|Mark Sold Out|Create Item/);
  });

  it('omits description container for null, empty, and whitespace-only descriptions and marks Sold Out', () => {
    for (const emptyVal of [null, '', '   ']) {
      const html = renderToStaticMarkup(
        <CustomerMenuCard
          item={makeMenuItem({
            name: 'Filter Coffee',
            short_description: emptyVal,
            is_sold_out: true,
            image_url: 'javascript:alert(1)',
          })}
        />,
      );
      assert.doesNotMatch(html, /line-clamp-2/);
      assert.doesNotMatch(html, /javascript:alert/);
      assert.match(html, /Sold Out/);
    }
  });

  it('filters customer menu items by name, category, short_description, and availability', () => {
    const list: MenuItemDto[] = [
      makeMenuItem({
        id: '1',
        name: 'Masala Dosa',
        category: 'South Indian',
        short_description: 'Crispy crepe with potato filling',
      }),
      makeMenuItem({
        id: '2',
        name: 'Filter Coffee',
        category: 'Beverages',
        short_description: null,
        is_sold_out: true,
      }),
      makeMenuItem({
        id: '3',
        name: 'Paneer Roll',
        category: 'Quick Bites',
        short_description: 'Mint sauce and grilled cottage cheese',
      }),
    ];

    assert.deepEqual(
      filterCustomerMenuItems(list, { query: 'mint sauce', category: '', availableOnly: false }).map(
        (i) => i.id,
      ),
      ['3'],
    );
    assert.deepEqual(
      filterCustomerMenuItems(list, { query: '', category: '', availableOnly: true }).map(
        (i) => i.id,
      ),
      ['1', '3'],
    );
    assert.deepEqual(
      filterCustomerMenuItems(list, {
        query: 'coffee',
        category: 'Beverages',
        availableOnly: false,
      }).map((i) => i.id),
      ['2'],
    );
  });

  it('preserves RESTRICTED_WEB_ROLES on operator portals while allowing customer /menu access', () => {
    assert.deepEqual(RESTRICTED_WEB_ROLES, ['STUDENT', 'TEACHER', 'GUEST']);
    assert.equal(isWebPortalRole('STUDENT'), false);
    assert.equal(isWebPortalRole('TEACHER'), false);
    assert.equal(isWebPortalRole('GUEST'), false);
    assert.equal(isRestrictedWebRole('STUDENT'), true);
    assert.equal(getHomePathForRole('STUDENT'), null);

    assert.equal(canAccessCustomerMenu('STUDENT'), true);
    assert.equal(canAccessCustomerMenu('TEACHER'), true);
    assert.equal(canAccessCustomerMenu('GUEST'), true);
    assert.equal(canAccessCustomerMenu('STAFF'), true);
    assert.equal(MENU_ALLOWED_ROLES.includes('STUDENT'), true);

    assert.equal(isCustomerMenuPath('/menu'), true);
    assert.equal(isCustomerMenuPath('/menu?canteen_id=123'), true);
    assert.equal(isCustomerMenuPath('/staff/menu'), false);
    assert.equal(isCustomerMenuPath('/canteen-admin/menu'), false);
  });
});

describe('PRD 46 — API normalization and Mock Transport CRUD + Customer permissions', () => {
  it('normalizes populated, null, missing, empty, whitespace, and legacy descriptions', () => {
    assert.equal(
      normalizeMenuItem(makeMenuItem({ short_description: '  Freshly brewed  ' })).short_description,
      'Freshly brewed',
    );
    assert.equal(normalizeMenuItem(makeMenuItem({ short_description: null })).short_description, null);
    assert.equal(normalizeMenuItem(makeMenuItem({ short_description: '' })).short_description, null);
    assert.equal(
      normalizeMenuItem(makeMenuItem({ short_description: '   ' })).short_description,
      null,
    );

    const legacyPayload = {
      ...makeMenuItem(),
      description: 'Legacy field description',
    } as MenuItemDto;
    delete (legacyPayload as { short_description?: string | null }).short_description;
    assert.equal(normalizeMenuItem(legacyPayload).short_description, 'Legacy field description');
  });

  it('supports Canteen Admin create/edit/clear via mockTransport without clobbering special tags, and enforces Customer read-only access', async () => {
    const auth = await getAuthAdapter();
    await auth.signInWithPassword('canteenadmin@rvce.edu', 'password123');

    const initialList = await listCanteenMenuItems(CANTEEN_ID);
    assert.ok(initialList.length >= 5);
    assert.ok(initialList.some((m) => m.short_description === null));
    assert.ok(initialList.some((m) => typeof m.short_description === 'string'));

    const created = await createCanteenMenuItem(CANTEEN_ID, {
      name: 'Rava Idli',
      category: 'South Indian',
      price: 50,
      veg_non_veg: 'VEG',
      prep_time_minutes: 10,
      short_description: 'Soft semolina cakes with cashews',
    });
    assert.equal(created.short_description, 'Soft semolina cakes with cashews');

    const tagged = await updateMenuItemSpecial(created.id, {
      is_special: true,
      special_tag: 'Morning Hit',
    });
    assert.equal(tagged.is_special, true);
    assert.equal(tagged.special_tag, 'Morning Hit');

    const editedPriceOnly = await updateCanteenMenuItem(CANTEEN_ID, created.id, { price: 55 });
    assert.equal(editedPriceOnly.short_description, 'Soft semolina cakes with cashews');
    assert.equal(editedPriceOnly.is_special, true);
    assert.equal(editedPriceOnly.special_tag, 'Morning Hit');

    const cleared = await updateCanteenMenuItem(CANTEEN_ID, created.id, {
      short_description: null,
    });
    assert.equal(cleared.short_description, null);
    assert.equal(cleared.is_special, true);

    await auth.signInWithPassword('student@rvce.edu', 'password123');
    const studentCanteens = await listCanteens();
    assert.ok(studentCanteens.length >= 1);

    const studentMenu = await listCanteenMenuItems(studentCanteens[0]!.id);
    const fetchedCreated = studentMenu.find((m) => m.id === created.id);
    assert.ok(fetchedCreated);
    assert.equal(fetchedCreated.short_description, null);

    await assert.rejects(
      () =>
        createCanteenMenuItem(CANTEEN_ID, {
          name: 'Unauthorized Item',
          category: 'Snacks',
          price: 20,
          veg_non_veg: 'VEG',
          prep_time_minutes: 5,
        }),
      (err: unknown) => err instanceof AppApiError && err.status === 403,
    );

    await assert.rejects(
      () => deleteCanteenMenuItem(CANTEEN_ID, created.id),
      (err: unknown) => err instanceof AppApiError && err.status === 403,
    );

    await auth.signInWithPassword('canteenadmin@rvce.edu', 'password123');
    await deleteCanteenMenuItem(CANTEEN_ID, created.id);
    await auth.signOut();
  });
});
