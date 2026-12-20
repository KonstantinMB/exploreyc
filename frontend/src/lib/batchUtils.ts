// Helper functions for working with YC batch names

export interface BatchInfo {
  name: string;
  count: number;
}

const SEASON_ORDER: Record<string, number> = {
  Winter: 1,
  Spring: 2,
  Summer: 3,
  Fall: 4,
};

const SEASON_SHORT: Record<string, string> = {
  Winter: 'W',
  Spring: 'SP',
  Summer: 'S',
  Fall: 'F',
};

// Convert batch name to sortable number (e.g., "Winter 2026" -> 202601, "Fall 2026" -> 202604)
function batchToSortableNumber(batchName: string): number {
  const match = batchName.match(/(Winter|Spring|Summer|Fall)\s+(\d{4})/);
  if (!match) return 0;

  const seasonNumber = SEASON_ORDER[match[1]] ?? 0;
  const year = parseInt(match[2], 10);
  return year * 100 + seasonNumber;
}

// Get sorted batches by chronological order (newest first)
export function getSortedBatches(batches: Record<string, number>): BatchInfo[] {
  return Object.entries(batches)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => batchToSortableNumber(b.name) - batchToSortableNumber(a.name));
}

// Get the second-most recent batch
export function getSecondMostRecentBatch(batches?: Record<string, number>): BatchInfo | null {
  if (!batches) return null;

  const sorted = getSortedBatches(batches);
  return sorted.length >= 2 ? sorted[1] : (sorted.length === 1 ? sorted[0] : null);
}

// Get the most recent batch
export function getMostRecentBatch(batches?: Record<string, number>): BatchInfo | null {
  if (!batches) return null;

  const sorted = getSortedBatches(batches);
  return sorted.length > 0 ? sorted[0] : null;
}

// Convert full batch name to short format (e.g., "Winter 2026" -> "W26", "Spring 2026" -> "SP26", "Fall 2026" -> "F26")
export function batchToShortFormat(batchName: string): string {
  const match = batchName.match(/(Winter|Spring|Summer|Fall)\s+(\d{4})/);
  if (match) {
    const code = SEASON_SHORT[match[1]] ?? match[1][0];
    const year = match[2].slice(-2);
    return `${code}${year}`;
  }
  return batchName;
}
