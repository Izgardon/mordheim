import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// api
import {
  fetchPushSettings,
  removeDevice,
  saveDevice,
  sendTestPush,
  setPushKinds,
} from "../api/push-api";

// utils
import { getRefusalMessage } from "@/lib/get-error-message";
import { deviceSubscription, subscribeDevice, unsubscribeDevice } from "@/lib/push/push-device";
import { queryKeys } from "@/lib/query-keys";

// types
import type { PushSettings } from "../api/push-api";

/** Whether this server sends pushes, its key and the player's kinds. */
export function usePushSettings() {
  return useQuery({
    queryKey: queryKeys.account.push(),
    queryFn: ({ signal }) => fetchPushSettings(signal),
  });
}

/** This device's subscription's endpoint, or null. */
export function usePushDevice() {
  return useQuery({
    queryKey: queryKeys.account.pushDevice(),
    queryFn: async () => (await deviceSubscription())?.endpoint ?? null,
    staleTime: Infinity,
    retry: false,
  });
}

/** Turn this device on (permission asked on the tap) or off; the server keeps or drops it. */
export function usePushDeviceSwitch(publicKey: string | null) {
  const queryClient = useQueryClient();
  const setDevice = (endpoint: string | null) =>
    queryClient.setQueryData(queryKeys.account.pushDevice(), endpoint);

  const turnOn = useMutation({
    mutationFn: async () => {
      const subscription = await subscribeDevice(publicKey ?? "");
      await saveDevice(subscription);
      return subscription.endpoint ?? null;
    },
    onSuccess: setDevice,
  });
  const turnOff = useMutation({
    mutationFn: async () => {
      const endpoint = await unsubscribeDevice();
      if (endpoint) await removeDevice(endpoint);
    },
    onSuccess: () => setDevice(null),
  });
  const failed = turnOn.error ?? turnOff.error;
  return {
    turnOn: () => turnOn.mutate(),
    turnOff: () => turnOff.mutate(),
    isPending: turnOn.isPending || turnOff.isPending,
    error: failed ? getRefusalMessage(failed, "Couldn't change notifications on this device.") : "",
  };
}

/** A kind's switch: the server answers every kind, which replaces what Account shows. */
export function usePushKinds() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ kind, on }: { kind: string; on: boolean }) => setPushKinds({ [kind]: on }),
    onSuccess: (settings: PushSettings) =>
      queryClient.setQueryData(queryKeys.account.push(), settings),
    onError: (error) => toast(getRefusalMessage(error, "Couldn't save that.")),
  });
}

/**
 * Send a test: this device's subscription is sent again first (the server may have lost it, a
 * wiped database), then one push goes to each of the player's devices.
 */
export function useTestPush() {
  return useMutation({
    mutationFn: async () => {
      const subscription = await deviceSubscription();
      if (subscription) await saveDevice(subscription.toJSON());
      return sendTestPush();
    },
    onSuccess: ({ sent }) => toast(sent === 1 ? "Sent to 1 device." : `Sent to ${sent} devices.`),
    onError: (error) => toast(getRefusalMessage(error, "Couldn't send a test.")),
  });
}
