import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { MoreMenu } from "@/components/ui/more-menu";
import { cn } from "@/lib/utils";

import type { useMapWrites } from "../api/map-queries";
import type { MapEditor, MapTool } from "../hooks/useMapEditor";
import { resizeImage } from "../image-resize";
import type { MapPicture } from "../types";

const TOOLS: { tool: MapTool; label: string }[] = [
  { tool: "move", label: "Move" },
  { tool: "connect", label: "Connect" },
];

/**
 * The editor's bar: Move or Connect, Add district (placed in the middle of the view, then dragged),
 * and the ⋯ menu for the picture (the art, plain parchment, an uploaded image) and the reset.
 */
export default function MapEditBar({
  editor,
  writes,
  picture,
  onAdd,
  resetsRules,
}: {
  editor: MapEditor;
  writes: ReturnType<typeof useMapWrites>;
  picture: MapPicture;
  onAdd: () => void;
  /** Whether a reset replaces the map's rules too: the server's, for whoever may write them. */
  resetsRules: boolean;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [resetting, setResetting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const show = (background: MapPicture["background"]) =>
    writes.background.mutate(background, {
      onError: editor.failed("Couldn't change the picture."),
    });
  const upload = async (picked: File | undefined) => {
    if (!picked) return;
    setUploading(true);
    try {
      const image = await resizeImage(picked);
      await writes.upload.mutateAsync(image);
    } catch (error) {
      editor.failed("Couldn't upload the picture.")(error);
    } finally {
      setUploading(false);
      if (file.current) file.current.value = "";
    }
  };
  const menu = [
    {
      label: "Show the city of Mordheim",
      onSelect: () => show("mordheim"),
      disabled: picture.background === "mordheim",
    },
    {
      label: "Show plain parchment",
      onSelect: () => show("plain"),
      disabled: picture.background === "plain",
    },
    ...(picture.image
      ? [
          {
            label: "Show the uploaded picture",
            onSelect: () => show("image"),
            disabled: picture.background === "image",
          },
        ]
      : []),
    {
      label: picture.image ? "Upload another picture" : "Upload a picture",
      onSelect: () => file.current?.click(),
    },
    ...(picture.image
      ? [
          {
            label: "Remove the uploaded picture",
            onSelect: () =>
              writes.removeImage.mutate(undefined, {
                onError: editor.failed("Couldn't remove it."),
              }),
          },
        ]
      : []),
    { label: "Reset to the default map", onSelect: () => setResetting(true) },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Tool" className="flex border border-strong">
        {TOOLS.map(({ tool, label }) => (
          <button
            key={tool}
            type="button"
            aria-pressed={editor.tool === tool}
            onClick={() => editor.setTool(tool)}
            className={cn(
              "h-10 px-3 text-sm font-bold",
              editor.tool === tool
                ? "bg-primary text-on-accent"
                : "bg-surface text-text2 hover:bg-raised"
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <Button variant="secondary" onClick={onAdd} disabled={writes.save.isPending}>
        Add district
      </Button>
      <MoreMenu label="Map picture and reset" entries={menu} />
      {uploading ? <span className="text-sm text-muted-foreground">Uploading…</span> : null}
      <input
        ref={file}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Upload a picture"
        onChange={(event) => void upload(event.target.files?.[0])}
      />
      <ConfirmDialog
        open={resetting}
        onOpenChange={setResetting}
        title="Reset the map"
        description={
          <p className="m-0 text-ink">
            {resetsRules
              ? "The map's rules, and every district with its rules and roads, are replaced by the default map of Mordheim, and nobody holds any district. The picture stays as it is."
              : "Every district with its rules and roads is replaced by the default map of Mordheim, and nobody holds any district. The map's rules and the picture stay as they are."}
          </p>
        }
        confirmText="Reset"
        isConfirming={writes.reset.isPending}
        onConfirm={() =>
          writes.reset.mutate(undefined, {
            onSuccess: () => setResetting(false),
            onError: editor.failed("Couldn't reset the map."),
          })
        }
      />
    </div>
  );
}
