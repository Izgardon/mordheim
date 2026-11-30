import { apiRequest } from "@/lib/api-client";
import { socketIdHeaders } from "@/lib/realtime/socket-headers";

import type {
  CampaignMapPage,
  DistrictHoldingAnswer,
  DistrictPayload,
  MapBackground,
  MapConnection,
  MapDistrict,
  MapPicture,
} from "../types";

const base = (campaignId: number) => `/campaigns/${campaignId}/map/`;

/** The map whole: its picture, districts, roads and whom you take a district for. */
export function readMap(campaignId: number) {
  return apiRequest<CampaignMapPage>(base(campaignId));
}

/** The uploaded picture, as a Blob (its hash in the URL, so a new picture is a new address). */
export function readMapImage(campaignId: number, hash: string, signal?: AbortSignal) {
  return apiRequest<Blob>(`${base(campaignId)}image/?v=${hash}`, { responseType: "blob", signal });
}

export function setMapBackground(campaignId: number, background: MapBackground) {
  return apiRequest<MapPicture>(base(campaignId), {
    method: "PATCH",
    headers: socketIdHeaders(),
    body: { background },
  });
}

/** The picture is this image now (already resized on the page), with its size in pixels. */
export function uploadMapImage(campaignId: number, image: Blob, width: number, height: number) {
  return apiRequest<MapPicture>(`${base(campaignId)}image/?width=${width}&height=${height}`, {
    method: "PUT",
    headers: socketIdHeaders(),
    file: image,
  });
}

export function removeMapImage(campaignId: number) {
  return apiRequest<MapPicture>(`${base(campaignId)}image/`, {
    method: "DELETE",
    headers: socketIdHeaders(),
  });
}

/** Back to the default map: every district comes off (nobody holds them) and the layout's come in. */
export function resetMap(campaignId: number) {
  return apiRequest<void>(`${base(campaignId)}reset/`, {
    method: "POST",
    headers: socketIdHeaders(),
  });
}

export function createDistrict(campaignId: number, payload: DistrictPayload) {
  return apiRequest<MapDistrict>(`${base(campaignId)}districts/`, {
    method: "POST",
    headers: socketIdHeaders(),
    body: payload,
  });
}

export function updateDistrict(campaignId: number, id: number, payload: DistrictPayload) {
  return apiRequest<MapDistrict>(`${base(campaignId)}districts/${id}/`, {
    method: "PATCH",
    headers: socketIdHeaders(),
    body: payload,
  });
}

/** Takes it off the map for everyone (a soft delete), its roads with it. */
export function deleteDistrict(campaignId: number, id: number) {
  return apiRequest<void>(`${base(campaignId)}districts/${id}/`, {
    method: "DELETE",
    headers: socketIdHeaders(),
  });
}

export function connectDistricts(campaignId: number, a: number, b: number) {
  return apiRequest<MapConnection>(`${base(campaignId)}connections/`, {
    method: "POST",
    headers: socketIdHeaders(),
    body: { a, b },
  });
}

export function disconnectDistricts(campaignId: number, connectionId: number) {
  return apiRequest<void>(`${base(campaignId)}connections/${connectionId}/`, {
    method: "DELETE",
    headers: socketIdHeaders(),
  });
}

/** Take it for a warband, or give it up: the server logs it on the warbands it touches. */
export function changeDistrictHolder(
  campaignId: number,
  id: number,
  action: "take" | "give-up",
  warbandId?: number
) {
  return apiRequest<DistrictHoldingAnswer>(`${base(campaignId)}districts/${id}/${action}/`, {
    method: "POST",
    headers: socketIdHeaders(),
    body: warbandId ? { warband_id: warbandId } : {},
  });
}
