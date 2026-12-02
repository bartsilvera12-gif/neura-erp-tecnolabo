import { NextRequest, NextResponse } from "next/server";
import { getTenantSupabaseFromAuth } from "@/lib/supabase/tenant-api";
import { fetchDataSchemaForEmpresaId } from "@/lib/supabase/empresa-data-schema";
import { errorResponse } from "@/lib/api/response";
import { API_ERRORS } from "@/lib/api/errors";
import { getChatPostgresPool, quoteSchemaTable } from "@/lib/supabase/chat-pg-pool";
import { assertAllowedChatDataSchema } from "@/lib/supabase/chat-data-schema";

/**
 * GET /api/ventas/[id]/kude
 * Redirige al KuDE (PDF) de la factura de la venta. Permite un link directo
 * desde el listado de ventas (sirve para facturas anuladas).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const ctx = await getTenantSupabaseFromAuth(request);
    if (!ctx) return NextResponse.json(errorResponse(API_ERRORS.UNAUTHORIZED), { status: 401 });
    const schema = await fetchDataSchemaForEmpresaId(ctx.auth.empresa_id);
    assertAllowedChatDataSchema(schema);
    const p = getChatPostgresPool();
    if (!p) throw new Error("Pool no disponible.");
    const tFac = quoteSchemaTable(schema, "facturas");
    const q = await p.query(
      `SELECT id FROM ${tFac} WHERE venta_id = $1::uuid AND empresa_id = $2::uuid LIMIT 1`,
      [id, ctx.auth.empresa_id],
    );
    if ((q.rowCount ?? 0) === 0) {
      return NextResponse.json(errorResponse("Esta venta no tiene factura emitida."), { status: 404 });
    }
    // Redirección relativa: detrás del proxy request.url trae el host interno (0.0.0.0:3000).
    return new NextResponse(null, {
      status: 307,
      headers: { Location: `/api/facturas/${String(q.rows[0].id)}/sifen/kude` },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "No se pudo abrir el KuDE.";
    return NextResponse.json(errorResponse(msg), { status: 500 });
  }
}
