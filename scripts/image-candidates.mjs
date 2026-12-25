// Browsers select by intrinsic width, not by transfer size. Remove candidates
// that needlessly cost more than an equally large or larger equivalent image.
export const posixPath = value => value.replaceAll('\\', '/');

export function efficientCandidates(candidates) {
  return candidates.filter((candidate, index) => !candidates.some((other, otherIndex) =>
    otherIndex !== index && other.width >= candidate.width && other.bytes <= candidate.bytes &&
    (other.width > candidate.width || other.bytes < candidate.bytes || otherIndex < index)
  )).sort((a, b) => a.width - b.width);
}

export function equivalentGeometry(original, candidate) {
  return candidate.width <= original.width && !candidate.animated &&
    Math.abs(candidate.height - candidate.width * original.height / original.width) <=
      Math.max(1, candidate.height * 0.01);
}
