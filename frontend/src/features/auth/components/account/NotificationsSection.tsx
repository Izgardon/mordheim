// components
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { AuthFormError } from "../AuthField";
import { AccountSection } from "./AccountSection";

// hooks
import {
  usePushDevice,
  usePushDeviceSwitch,
  usePushKinds,
  usePushSettings,
  useTestPush,
} from "../../hooks/use-push";

// utils
import { BLOCKED_MESSAGE, pushSupport } from "@/lib/push/push-device";

export const IOS_INSTALL_FIRST =
  "Add the app to your Home Screen first (Share, then Add to Home Screen), then turn them on there.";
export const UNSUPPORTED = "This browser can't show notifications.";

/**
 * Phone notifications (Web Push; William, 2 Dec 2026): this device on or off (and a test push
 * once it is on), then the kinds the server sends with a switch each, which hold for every
 * device. Hidden while the server has push off.
 */
export function NotificationsSection() {
  const settings = usePushSettings();
  if (!settings.data?.enabled) return null;
  const { public_key: publicKey, kinds } = settings.data;

  return (
    <AccountSection title="Notifications">
      <DeviceControl publicKey={publicKey} />
      <KindSwitches kinds={kinds} />
    </AccountSection>
  );
}

function DeviceControl({ publicKey }: { publicKey: string | null }) {
  const support = pushSupport();
  const device = usePushDevice();
  const toggle = usePushDeviceSwitch(publicKey);

  if (support === "ios-install") return <Note text={IOS_INSTALL_FIRST} />;
  if (support === "unsupported") return <Note text={UNSUPPORTED} />;
  if (support === "blocked") return <Note text={BLOCKED_MESSAGE} />;
  if (device.isPending) return null;
  const on = Boolean(device.data);
  return (
    <>
      <AuthFormError message={toggle.error} />
      <div className="flex flex-wrap gap-2">
        <Button
          variant={on ? "secondary" : "primary"}
          disabled={toggle.isPending}
          onClick={on ? toggle.turnOff : toggle.turnOn}
        >
          {on ? "Turn off on this device" : "Turn on notifications on this device"}
        </Button>
        {on ? <TestButton /> : null}
      </div>
    </>
  );
}

function KindSwitches({ kinds }: { kinds: { kind: string; label: string; on: boolean }[] }) {
  const save = usePushKinds();
  return (
    <div className="flex flex-col gap-1">
      {kinds.map((kind) => (
        <Switch
          key={kind.kind}
          look="plain"
          checked={kind.on}
          disabled={save.isPending}
          onCheckedChange={(on) => save.mutate({ kind: kind.kind, on })}
        >
          {kind.label}
        </Switch>
      ))}
    </div>
  );
}

function TestButton() {
  const test = useTestPush();
  return (
    <Button variant="secondary" disabled={test.isPending} onClick={() => test.mutate()}>
      {test.isPending ? "Sending..." : "Send a test"}
    </Button>
  );
}

function Note({ text }: { text: string }) {
  return <p className="m-0 text-sm text-text2">{text}</p>;
}
