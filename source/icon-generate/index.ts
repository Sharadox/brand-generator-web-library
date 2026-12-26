import type { AssetDocument, Layers } from "@sharadox/brand-generator-web-library/asset-document/type";
import type { Input } from "@sharadox/brand-generator-web-library/input-read/type";
import type { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { writeDocuments } from "@sharadox/brand-generator-web-library/asset-document";
import { composeAsset, selectCompositions } from "@sharadox/brand-generator-web-library/asset-compose";
import { compositionFolder } from "@sharadox/brand-generator-web-library/background-generate";
import { applyCornerToArtwork, applyCornerToShapes } from "@sharadox/brand-generator-web-library/corner-apply";

/**
 * The icon alone, in every configured corner style, color style and palette (`icon/<corner>/<color
 * style>/<palette>`: the input's palette, or each of `palettes` in its place), and added to its configured
 * backgrounds. Another icon drawn with the same settings goes to its own `folder` (`calendar/icon`: one of
 * `icon.folders`).
 *
 * @example
 * documents.push(...generateIcon(design, icon, background));
 * documents.push(...generateIcon(design, calendarIcon, background, "calendar/icon"));
 */
export function generateIcon(design: BrandDesign, icon: Input, background: Input, folder = "icon"): AssetDocument[] {
  const settings = design.configuration.icon;
  const result: AssetDocument[] = [];
  const own = design.token(settings.palette);
  for (const corner of settings.cornerStyles) {
    const radius = design.radius(corner);
    for (const palette of settings.palettes ?? [settings.palette]) {
      const token = design.paint(palette, icon.width, icon.height);
      const alone: Layers = {
        namedView: icon.namedView,
        width: icon.width,
        height: icon.height,
        inset: [0, 0],
        indexStyle: icon.indexStyle.map(([key, value]) => [key, value === own ? token : value]),
        index: applyCornerToArtwork(icon.index, radius),
        guideStrokeWidth: "0.05",
        template: applyCornerToShapes(icon.template, radius, radius),
      };
      result.push(...iconStyles(design, background, folder.split("/"), corner, palette, alone));
    }
  }
  return result;
}

/** The icon in one corner style and palette, in every color style, alone and on its backgrounds. */
function iconStyles(
  design: BrandDesign,
  background: Input,
  root: string[],
  corner: string,
  palette: string,
  alone: Layers,
): AssetDocument[] {
  const settings = design.configuration.icon;
  return settings.colorStyles.flatMap((style) => {
    const folder = [...root, corner, style, palette];
    return [
      ...writeDocuments(design, folder, style, alone, settings.exports),
      ...selectCompositions(design, settings.backgrounds, corner, style).flatMap(([backgroundCorner, canvas]) =>
        writeDocuments(
          design,
          compositionFolder(design, folder, canvas, backgroundCorner, style),
          style,
          composeAsset(design, alone, "icon", background, canvas, backgroundCorner, style),
          settings.exports,
        ),
      ),
    ];
  });
}
