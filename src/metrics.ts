export function detectionRate(caught: number, total: number): string {
    if (total === 0) return "—";
    if (!Number.isFinite(caught)) return "—";
    const rate = Math.round((caught / total) * 100);
    return rate.toString() + "%";
}
