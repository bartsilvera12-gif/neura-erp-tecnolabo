import type { AppSupabaseClient } from "@/lib/supabase/schema";

/**
 * Si la factura pertenece a una venta ANULADA, devuelve el número de esa venta; si no, null.
 *
 * Una venta anulada no puede terminar con su documento electrónico vigente en la SET: es lo
 * que dejó FAC-000196 aprobada en SIFEN después de anular VTA-000200 (ticket #1074). Desde
 * que la factura se firma al imprimir y va a la SET a la noche, anular la venta entre la
 * firma y el envío dejaba que el envío diario la aprobara igual.
 */
export async function ventaAnuladaDeFactura(
  supabase: AppSupabaseClient,
  empresaId: string,
  facturaId: string
): Promise<string | null> {
  const { data: f } = await supabase
    .from("facturas")
    .select("venta_id")
    .eq("id", facturaId)
    .eq("empresa_id", empresaId)
    .maybeSingle();
  const ventaId = (f as { venta_id?: string | null } | null)?.venta_id;
  if (!ventaId) return null;
  const { data: v } = await supabase
    .from("ventas")
    .select("estado, numero_control")
    .eq("id", ventaId)
    .eq("empresa_id", empresaId)
    .maybeSingle();
  const venta = v as { estado?: string | null; numero_control?: string | null } | null;
  if (String(venta?.estado ?? "").trim().toLowerCase() !== "anulada") return null;
  return String(venta?.numero_control ?? "").trim() || "la venta";
}
