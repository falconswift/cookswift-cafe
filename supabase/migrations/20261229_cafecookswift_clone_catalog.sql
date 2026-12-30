-- Clone restaurant menu/catalog (products, categories, sizes, tables, deals) between shops.
-- Does not copy sales, invoices, or staff.

CREATE OR REPLACE FUNCTION public.cafecookswift_clone_restaurant_catalog(
  p_source_shop uuid,
  p_target_shop uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_summary jsonb := '{}'::jsonb;
  v_n bigint;
BEGIN
  IF p_source_shop IS NULL OR p_target_shop IS NULL THEN
    RAISE EXCEPTION 'source and target shop_id required';
  END IF;
  IF p_source_shop = p_target_shop THEN
    RAISE EXCEPTION 'source and target must differ';
  END IF;

  CREATE TEMP TABLE IF NOT EXISTS _cc_cat_map (old_id uuid PRIMARY KEY, new_id uuid NOT NULL) ON COMMIT DROP;
  TRUNCATE _cc_cat_map;

  DELETE FROM public.restaurant_deal_items rdi
  USING public.restaurant_deals rd
  WHERE rdi.deal_id = rd.id AND rd.shop_id = p_target_shop;
  DELETE FROM public.restaurant_deals WHERE shop_id = p_target_shop;

  DELETE FROM public.menu_product_sizes mps
  USING public.products p
  WHERE mps.product_id = p.id AND p.shop_id = p_target_shop;

  DELETE FROM public.products WHERE shop_id = p_target_shop;
  DELETE FROM public.categories WHERE shop_id = p_target_shop;

  INSERT INTO _cc_cat_map (old_id, new_id)
  SELECT c.id, gen_random_uuid()
  FROM public.categories c
  WHERE c.shop_id = p_source_shop;

  INSERT INTO public.categories (id, shop_id, name, description, image_url, sort_order, is_active, parent_id)
  SELECT m.new_id, p_target_shop, c.name, c.description, c.image_url, c.sort_order, c.is_active, NULL
  FROM public.categories c
  JOIN _cc_cat_map m ON m.old_id = c.id;

  CREATE TEMP TABLE IF NOT EXISTS _cc_prod_map (old_id uuid PRIMARY KEY, new_id uuid NOT NULL) ON COMMIT DROP;
  TRUNCATE _cc_prod_map;

  INSERT INTO _cc_prod_map (old_id, new_id)
  SELECT p.id, gen_random_uuid()
  FROM public.products p
  WHERE p.shop_id = p_source_shop;

  INSERT INTO public.products (
    id, shop_id, name, code, unit, sale_price_single, purchase_price_single,
    current_stock, category_id, note, is_ingredient, kitchen_station_id,
    not_discounted, show_in_restaurant_pos, tax_rate, barcode, reorder_level
  )
  SELECT
    pm.new_id,
    p_target_shop,
    p.name, p.code, p.unit, p.sale_price_single, p.purchase_price_single,
    COALESCE(p.current_stock, 0),
    cm.new_id,
    p.note, p.is_ingredient, NULL::uuid,
    p.not_discounted, p.show_in_restaurant_pos, p.tax_rate, p.barcode, p.reorder_level
  FROM public.products p
  JOIN _cc_prod_map pm ON pm.old_id = p.id
  LEFT JOIN _cc_cat_map cm ON cm.old_id = p.category_id;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'menu_product_sizes'
  ) THEN
    INSERT INTO public.menu_product_sizes (id, product_id, size_name, sale_price, is_available, sort_order)
    SELECT gen_random_uuid(), pm.new_id, mps.size_name, mps.sale_price, mps.is_available, mps.sort_order
    FROM public.menu_product_sizes mps
    JOIN _cc_prod_map pm ON pm.old_id = mps.product_id;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_summary := v_summary || jsonb_build_object('menu_sizes_cloned', v_n);
  END IF;

  DELETE FROM public.restaurant_tables WHERE shop_id = p_target_shop;
  INSERT INTO public.restaurant_tables (
    id, shop_id, name, capacity, zone, sort_order, status, active_invoice_id
  )
  SELECT gen_random_uuid(), p_target_shop, t.name, t.capacity, t.zone, t.sort_order, 'available', NULL
  FROM public.restaurant_tables t
  WHERE t.shop_id = p_source_shop;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  v_summary := v_summary || jsonb_build_object('tables_cloned', v_n);

  CREATE TEMP TABLE IF NOT EXISTS _cc_deal_map (old_id uuid PRIMARY KEY, new_id uuid NOT NULL) ON COMMIT DROP;
  TRUNCATE _cc_deal_map;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'restaurant_deals'
  ) THEN
    INSERT INTO _cc_deal_map (old_id, new_id)
    SELECT d.id, gen_random_uuid()
    FROM public.restaurant_deals d
    WHERE d.shop_id = p_source_shop;

    INSERT INTO public.restaurant_deals (
      id, shop_id, name, description, deal_price, is_active, sort_order, image_url
    )
    SELECT dm.new_id, p_target_shop, d.name, d.description, d.deal_price, d.is_active, d.sort_order, d.image_url
    FROM public.restaurant_deals d
    JOIN _cc_deal_map dm ON dm.old_id = d.id;

    INSERT INTO public.restaurant_deal_items (
      id, deal_id, product_id, quantity, size_name, item_type, slot_label, allowed_product_ids
    )
    SELECT
      gen_random_uuid(),
      dm.new_id,
      pm.new_id,
      di.quantity,
      di.size_name,
      di.item_type,
      di.slot_label,
      di.allowed_product_ids
    FROM public.restaurant_deal_items di
    JOIN _cc_deal_map dm ON dm.old_id = di.deal_id
    JOIN _cc_prod_map pm ON pm.old_id = di.product_id;

    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_summary := v_summary || jsonb_build_object('deal_items_cloned', v_n);
  END IF;

  GET DIAGNOSTICS v_n = ROW_COUNT;
  SELECT COUNT(*) INTO v_n FROM public.products WHERE shop_id = p_target_shop;
  v_summary := v_summary || jsonb_build_object('products_cloned', v_n);

  RETURN v_summary;
END;
$$;

REVOKE ALL ON FUNCTION public.cafecookswift_clone_restaurant_catalog(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cafecookswift_clone_restaurant_catalog(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.cafecookswift_clone_restaurant_catalog(uuid, uuid) TO postgres;