import { describe, expect, it } from 'vitest';
import { efficientCandidates, equivalentGeometry, posixPath } from '../../../scripts/image-candidates.mjs';

describe('responsive image candidates', () => {
  it('retains a smaller existing variant rather than a more expensive generated copy', () => {
    const original = { width: 1341, bytes: 110000 };
    const old = { width: 800, bytes: 31161 };
    const fresh = { width: 800, bytes: 77240 };
    const smaller = { width: 480, bytes: 40000 };
    expect(efficientCandidates([fresh, smaller, old, original])).toEqual([old, original]);
  });

  it('retains cheap narrower images and original resolution', () => {
    const images = [{ width: 240, bytes: 100 }, { width: 800, bytes: 600 }, { width: 2000, bytes: 9000 }];
    expect(efficientCandidates(images)).toEqual(images);
  });

  it('rejects rotated or cropped variants and normalizes Windows asset paths', () => {
    const original = { width: 800, height: 1200 };
    expect(equivalentGeometry(original, { width: 500, height: 750 })).toBe(true);
    expect(equivalentGeometry(original, { width: 500, height: 333 })).toBe(false);
    expect(equivalentGeometry(original, { width: 500, height: 750, animated: true })).toBe(false);
    expect(posixPath('assets\\sub\\file.css')).toBe('assets/sub/file.css');
  });
});
