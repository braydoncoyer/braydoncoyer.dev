export type FrameShape = "rect" | "arch" | "circle";

export type FrameBox = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type MuseumSlot = {
  id: string;
  shape: FrameShape;
  desktop: FrameBox;
  mobile: FrameBox;
};

export const MUSEUM_DESKTOP_STAGE = { w: 640, h: 456 } as const;
export const MUSEUM_MOBILE_STAGE = { w: 350, h: 706 } as const;
export const MUSEUM_FRAME_INSET = 24;

export const museumSlots: readonly MuseumSlot[] = [
  {
    id: "slot-1",
    shape: "rect",
    desktop: { x: 0, y: 0, w: 176, h: 168 },
    mobile: { x: 0, y: 0, w: 168, h: 160 },
  },
  {
    id: "slot-2",
    shape: "rect",
    desktop: { x: 0, y: 180, w: 176, h: 276 },
    mobile: { x: 0, y: 172, w: 168, h: 264 },
  },
  {
    id: "slot-3",
    shape: "rect",
    desktop: { x: 188, y: 0, w: 280, h: 188 },
    mobile: { x: 180, y: 0, w: 170, h: 114 },
  },
  {
    id: "slot-4",
    shape: "circle",
    desktop: { x: 211, y: 208, w: 88, h: 88 },
    mobile: { x: 180, y: 124, w: 72, h: 72 },
  },
  {
    id: "slot-5",
    shape: "rect",
    desktop: { x: 334, y: 200, w: 134, h: 104 },
    mobile: { x: 262, y: 124, w: 88, h: 68 },
  },
  {
    id: "slot-6",
    shape: "rect",
    desktop: { x: 188, y: 316, w: 280, h: 140 },
    mobile: { x: 0, y: 448, w: 170, h: 85 },
  },
  {
    id: "slot-7",
    shape: "arch",
    desktop: { x: 480, y: 0, w: 160, h: 248 },
    mobile: { x: 180, y: 206, w: 170, h: 264 },
  },
  {
    id: "slot-8",
    shape: "rect",
    desktop: { x: 480, y: 260, w: 160, h: 196 },
    mobile: { x: 180, y: 482, w: 170, h: 208 },
  },
];

export function photoBox(box: FrameBox): { w: number; h: number } {
  return {
    w: box.w - MUSEUM_FRAME_INSET,
    h: box.h - MUSEUM_FRAME_INSET,
  };
}
