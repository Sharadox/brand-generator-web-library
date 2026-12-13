import type { AssetDocument, Layers } from "@sharadox/brand-generator-web-library/asset-document/type";
import type { Input } from "@sharadox/brand-generator-web-library/input-read/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { writeDocuments } from "@sharadox/brand-generator-web-library/asset-document";
import { composeAsset, selectCompositions } from "@sharadox/brand-generator-web-library/asset-compose";
import { compositionFolder } from "@sharadox/brand-generator-web-library/background-generate";
import { applyCornerToArtwork, applyCornerToShapes } from "@sharadox/brand-generator-web-library/corner-apply";

/**
 * The icon alone, in every configured corner style and color style (`icon/<corner>/<color style>/<palette>`), and
 * added to its configured backgrounds.
 *
 * @example
 * documents.push(...generateIcon(design, icon, background));
 */
export function generateIcon(design: BrandDesign, icon: Input, background: Input): AssetDocument[] {
  const settings = design.configuration.icon;
  const result: AssetDocument[] = [];
  for (const corner of settings.cornerStyles) {
    const radius = design.radius(corner);
    const alone: Layers = {
      namedView: icon.namedView,
      width: icon.width,
      height: icon.height,
      inset: [0, 0],
      indexStyle: icon.indexStyle,
      index: applyCornerToArtwork(icon.index, radius),
      guideStrokeWidth: "0.05",
      template: applyCornerToShapes(icon.template, radius, radius),
    };
    for (const style of settings.colorStyles) {
      const folder = ["icon", corner, style, settings.palette];
      result.push(...writeDocuments(design, folder, style, alone, settings.exports));
      for (const [backgroundCorner, canvas] of selectCompositions(design, settings.backgrounds, corner, style)) {
        const onBackground = composeAsset(design, alone, "icon", background, canvas, backgroundCorner);
        result.push(
          ...writeDocuments(
            design,
            compositionFolder(design, folder, canvas, backgroundCorner, style),
            style,
            onBackground,
            settings.exports,
          ),
        );
      }
    }
  }
  return result;
}
