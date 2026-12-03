import { useMapImageUrl } from "../api/map-queries";
import type { MapPicture } from "../types";
import MapArt from "./art/MapArt";

/**
 * What the map is drawn on: the app's art of Mordheim, plain parchment, or the picture a manager
 * uploaded (plain parchment while it loads, or if it can't be read offline).
 */
export default function MapBackdrop({
  campaignId,
  picture,
  width,
  height,
}: {
  campaignId: number;
  picture: MapPicture;
  width: number;
  height: number;
}) {
  const showsImage = picture.background === "image" && picture.image !== null;
  const image = useMapImageUrl(campaignId, showsImage ? (picture.image?.hash ?? null) : null);
  if (showsImage && image.url) {
    return (
      <img
        src={image.url}
        alt=""
        width={width}
        height={height}
        draggable={false}
        className="block max-w-none select-none"
      />
    );
  }
  return <MapArt plain={picture.background !== "mordheim"} />;
}
