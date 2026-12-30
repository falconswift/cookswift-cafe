/** Guest fields on POS — optional for KOT; settle may still require rider (delivery) or credit party. */

export type PosServiceMode = "dining" | "takeaway" | "delivery";

export function resolveRestaurantPosGuest(opts: {
  posMode: PosServiceMode;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  selectedCustomerId: string;
  partyName?: string | null;
  partyPhone?: string | null;
}): {
  customerName: string;
  customerPhone: string | null;
  customerAddress: string | null;
} {
  const typedName = opts.customerName.trim();
  const typedPhone = opts.customerPhone.trim();
  const typedAddress = opts.customerAddress.trim();
  const partyName = opts.partyName?.trim() || "";
  const partyPhone = opts.partyPhone?.trim() || "";

  const walkInLabel =
    opts.posMode === "delivery"
      ? "Delivery"
      : opts.posMode === "takeaway"
        ? "Takeaway"
        : "Walk-in Guest";

  const customerName =
    typedName ||
    partyName ||
    (opts.selectedCustomerId === "walkin" ? walkInLabel : "Guest");

  const customerPhone = typedPhone || partyPhone || null;
  const customerAddress = typedAddress || null;

  return { customerName, customerPhone, customerAddress };
}

export function kotGuestWarnings(
  posMode: PosServiceMode,
  guest: { customerName: string; customerPhone: string | null; customerAddress: string | null }
): string[] {
  const tips: string[] = [];
  if (posMode === "delivery") {
    if (!guest.customerPhone) tips.push("No phone on file — add before dispatch/rider if needed.");
    if (!guest.customerAddress) tips.push("No delivery address — add before rider dispatch.");
  }
  if (posMode === "takeaway" && !guest.customerPhone && guest.customerName === "Takeaway") {
    tips.push("Tip: add name or phone for pickup calls (optional for KOT).");
  }
  return tips;
}