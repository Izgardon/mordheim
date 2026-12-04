import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { CAMPAIGN_LIST_STALE_TIME_MS } from "@/features/campaigns/api/campaign-queries";
import { isCampaignId } from "@/features/campaigns/hooks/useCampaignQuery";
import type { RuleStore } from "@/features/rules/hooks/useCampaignRuleWrites";
import type { CampaignRule } from "@/features/rules/types/rule-types";
import { markLedgerStale } from "@/features/warbands/api/warband-cache";
import { queryKeys } from "@/lib/query-keys";

import { withDistrict, withoutDistrict, withoutRoad, withRoad } from "../map-graph";
import type { CampaignMapPage, DistrictPayload, MapBackground, MapDistrict } from "../types";
import {
  changeDistrictHolder,
  connectDistricts,
  createDistrict,
  deleteDistrict,
  disconnectDistricts,
  readMap,
  readMapImage,
  removeMapImage,
  resetMap,
  setMapBackground,
  updateDistrict,
  uploadMapImage,
} from "./map-api";

/** The campaign map, read only while the map is switched on. */
export function useCampaignMap(campaignId: number, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.campaign.map(campaignId),
    queryFn: () => readMap(campaignId),
    staleTime: CAMPAIGN_LIST_STALE_TIME_MS,
    enabled: enabled && isCampaignId(campaignId),
  });
}

/**
 * The uploaded picture as a `blob:` address the page can show (the API is another site, so an
 * `<img>` can't send the sign-in): read once per hash, kept offline, let go when it changes.
 */
export function useMapImageUrl(campaignId: number, hash: string | null) {
  const image = useQuery({
    queryKey: queryKeys.campaign.mapImage(campaignId, hash ?? ""),
    queryFn: ({ signal }) => readMapImage(campaignId, hash ?? "", signal),
    staleTime: Infinity,
    enabled: Boolean(hash) && isCampaignId(campaignId),
  });
  const [url, setUrl] = useState<string | null>(null);
  const blob = image.data;
  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const made = URL.createObjectURL(blob);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [blob]);
  return { url, isError: image.isError, isLoading: image.isLoading && Boolean(hash) };
}

function writePage(
  queryClient: QueryClient,
  campaignId: number,
  update: (page: CampaignMapPage) => CampaignMapPage
) {
  queryClient.setQueryData<CampaignMapPage>(
    queryKeys.campaign.map(campaignId),
    (page?: CampaignMapPage) => (page ? update(page) : page)
  );
}

/** The map's own rules' answers go into the map's cache (and reorder as their own list). */
export function useMapRuleStore(campaignId: number): RuleStore {
  const queryClient = useQueryClient();
  return {
    kind: "map",
    write: (update: (rules: CampaignRule[]) => CampaignRule[]) =>
      writePage(queryClient, campaignId, (page) => ({ ...page, rules: update(page.rules) })),
  };
}

/** The managers' writes (`manage_map`), each answer written into the map. */
export function useMapWrites(campaignId: number) {
  const queryClient = useQueryClient();
  const page = (update: (page: CampaignMapPage) => CampaignMapPage) =>
    writePage(queryClient, campaignId, update);
  const picture = (map: CampaignMapPage["map"]) => page((now) => ({ ...now, map }));
  return {
    /** A drag: the marker stays where it was dropped at once, and goes back if the save fails. */
    move: useMutation({
      mutationFn: ({ id, x, y }: { id: number; x: number; y: number }) =>
        updateDistrict(campaignId, id, { x, y }),
      onMutate: ({ id, x, y }) => {
        const before = queryClient.getQueryData<CampaignMapPage>(
          queryKeys.campaign.map(campaignId)
        );
        page((now) => ({
          ...now,
          districts: now.districts.map((d) => (d.id === id ? { ...d, x, y } : d)),
        }));
        return { before };
      },
      onError: (_error, _move, context) => {
        if (context?.before)
          queryClient.setQueryData(queryKeys.campaign.map(campaignId), context.before);
      },
      onSuccess: (saved) => page((now) => withDistrict(now, saved)),
    }),
    save: useMutation({
      mutationFn: ({ id, ...payload }: DistrictPayload & { id?: number }) =>
        id ? updateDistrict(campaignId, id, payload) : createDistrict(campaignId, payload),
      onSuccess: (saved) => page((now) => withDistrict(now, saved)),
    }),
    remove: useMutation({
      mutationFn: (id: number) => deleteDistrict(campaignId, id),
      onSuccess: (_answer, id) => page((now) => withoutDistrict(now, id)),
    }),
    connect: useMutation({
      mutationFn: ({ a, b }: { a: number; b: number }) => connectDistricts(campaignId, a, b),
      onSuccess: (road) => page((now) => withRoad(now, road)),
    }),
    disconnect: useMutation({
      mutationFn: (id: number) => disconnectDistricts(campaignId, id),
      onSuccess: (_answer, id) => page((now) => withoutRoad(now, id)),
    }),
    background: useMutation({
      mutationFn: (background: MapBackground) => setMapBackground(campaignId, background),
      onSuccess: picture,
    }),
    upload: useMutation({
      mutationFn: ({ blob, width, height }: { blob: Blob; width: number; height: number }) =>
        uploadMapImage(campaignId, blob, width, height),
      onSuccess: picture,
    }),
    removeImage: useMutation({ mutationFn: () => removeMapImage(campaignId), onSuccess: picture }),
    reset: useMutation({
      mutationFn: () => resetMap(campaignId),
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: queryKeys.campaign.map(campaignId) }),
    }),
  };
}

type Holding = { district: MapDistrict; action: "take" | "give-up"; warbandId?: number };

/**
 * Take or give up: the district as the server left it goes into the map, and the sheets and logs
 * of the warbands it touched (the holder before and after) read again; the caller shows warnings.
 */
export function useDistrictHolding(campaignId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ district, action, warbandId }: Holding) =>
      changeDistrictHolder(campaignId, district.id, action, warbandId),
    onSuccess: (answer, { district, warbandId }) => {
      writePage(queryClient, campaignId, (page) => withDistrict(page, answer.district));
      for (const id of new Set([district.holder?.id, warbandId, answer.district.holder?.id])) {
        if (!id) continue;
        void queryClient.invalidateQueries({
          queryKey: queryKeys.campaign.warbandSheet(campaignId, id),
        });
        markLedgerStale(queryClient, id);
      }
    },
  });
}
