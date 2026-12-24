import { OMAP_SCALE } from "./export/omap/symbols";
import type { Map as MaplibreMap } from "maplibre-gl";
import {
  extentCorners,
  extentEdgeMidpoints,
  moveExtent,
  resizeExtentFromCorner,
  rotateExtent,
  rotationDegFromPointer,
  type ExportExtent,
  type ExtentCorners,
  type LngLat,
} from "./export-extent";

type DragKind =
  | { type: "move" }
  | { type: "rotate" }
  | { type: "corner"; corner: keyof ExtentCorners };

const SVG_NS = "http://www.w3.org/2000/svg";

function project(map: MaplibreMap, point: LngLat): { x: number; y: number } {
  const p = map.project([point.lng, point.lat]);
  return { x: p.x, y: p.y };
}

export class ExportExtentOverlay {
  private readonly map: MaplibreMap;
  private readonly root: SVGSVGElement;
  private readonly mask: SVGPathElement;
  private readonly frame: SVGPolygonElement;
  private readonly crosshair: SVGGElement;
  private readonly rotateStem: SVGLineElement;
  private readonly handles: Record<string, SVGCircleElement>;
  private extent: ExportExtent | null = null;
  private drag: DragKind | null = null;
  private dragPointerId: number | null = null;
  private dragPanWasEnabled = false;
  private readonly onChange: (extent: ExportExtent) => void;
  private readonly getScale: () => number;

  constructor(
    map: MaplibreMap,
    host: HTMLElement,
    onChange: (extent: ExportExtent) => void,
    getScale: () => number = () => OMAP_SCALE
  ) {
    this.map = map;
    this.onChange = onChange;
    this.getScale = getScale;
    this.root = document.createElementNS(SVG_NS, "svg");
    this.root.classList.add("export-extent-overlay");
    this.root.setAttribute("aria-hidden", "true");

    this.mask = document.createElementNS(SVG_NS, "path");
    this.mask.classList.add("export-extent-mask");
    this.mask.setAttribute("fill-rule", "evenodd");
    this.frame = document.createElementNS(SVG_NS, "polygon");
    this.frame.classList.add("export-extent-frame");
    this.crosshair = document.createElementNS(SVG_NS, "g");
    this.crosshair.classList.add("export-extent-crosshair");
    this.rotateStem = document.createElementNS(SVG_NS, "line");
    this.rotateStem.classList.add("export-extent-rotate-stem");

    const hLine = document.createElementNS(SVG_NS, "line");
    const vLine = document.createElementNS(SVG_NS, "line");
    hLine.classList.add("export-extent-crosshair-line");
    vLine.classList.add("export-extent-crosshair-line");
    this.crosshair.append(hLine, vLine);

    this.handles = {
      topLeft: this.createHandle("topLeft", "corner"),
      topRight: this.createHandle("topRight", "corner"),
      bottomRight: this.createHandle("bottomRight", "corner"),
      bottomLeft: this.createHandle("bottomLeft", "corner"),
      move: this.createHandle("move", "move"),
      rotate: this.createHandle("rotate", "rotate"),
    };

    this.root.append(
      this.mask,
      this.frame,
      this.rotateStem,
      this.crosshair,
      ...Object.values(this.handles)
    );
    host.append(this.root);

    this.map.on("move", this.redraw);
    this.map.on("resize", this.redraw);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);
  }

  setExtent(extent: ExportExtent | null): void {
    this.extent = extent;
    this.root.classList.toggle("is-active", extent !== null);
    this.redraw();
  }

  destroy(): void {
    this.map.off("move", this.redraw);
    this.map.off("resize", this.redraw);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerUp);
    this.finishDrag();
    this.root.remove();
  }

  private createHandle(
    name: string,
    kind: "corner" | "move" | "rotate"
  ): SVGCircleElement {
    const handle = document.createElementNS(SVG_NS, "circle");
    handle.classList.add("export-extent-handle", `is-${kind}`);
    handle.setAttribute("r", kind === "move" ? "7" : "6");
    handle.addEventListener("pointerdown", (event) => {
      this.onHandlePointerDown(name, kind, event);
    });
    return handle;
  }

  private onHandlePointerDown(
    name: string,
    kind: "corner" | "move" | "rotate",
    event: PointerEvent
  ): void {
    if (!this.extent) return;
    event.preventDefault();
    event.stopPropagation();
    if (kind === "move") this.drag = { type: "move" };
    else if (kind === "rotate") this.drag = { type: "rotate" };
    else this.drag = { type: "corner", corner: name as keyof ExtentCorners };
    this.dragPointerId = event.pointerId;
    this.dragPanWasEnabled = this.map.dragPan.isEnabled();
    if (this.dragPanWasEnabled) this.map.dragPan.disable();
    (event.currentTarget as SVGCircleElement).setPointerCapture(
      event.pointerId
    );
  }

  private onPointerMove = (event: PointerEvent): void => {
    if (!this.drag || !this.extent || event.pointerId !== this.dragPointerId)
      return;
    const pointer = this.eventLngLat(event);
    const next =
      this.drag.type === "move"
        ? moveExtent(this.extent, pointer)
        : this.drag.type === "rotate"
          ? rotateExtent(
              this.extent,
              rotationDegFromPointer(this.extent, pointer) -
                (this.extent.convergenceDeg ?? 0)
            )
          : resizeExtentFromCorner(
              this.extent,
              this.drag.corner,
              pointer,
              this.getScale()
            );
    this.extent = next;
    this.onChange(next);
    this.redraw();
  };

  private onPointerUp = (event: PointerEvent): void => {
    if (event.pointerId !== this.dragPointerId) return;
    this.finishDrag();
  };

  private finishDrag(): void {
    if (this.dragPointerId === null) return;
    this.drag = null;
    this.dragPointerId = null;
    if (this.dragPanWasEnabled) this.map.dragPan.enable();
    this.dragPanWasEnabled = false;
  }

  private eventLngLat(event: PointerEvent): LngLat {
    const rect = this.map.getContainer().getBoundingClientRect();
    const lngLat = this.map.unproject([
      event.clientX - rect.left,
      event.clientY - rect.top,
    ]);
    return { lng: lngLat.lng, lat: lngLat.lat };
  }

  private redraw = (): void => {
    const { clientWidth: w, clientHeight: h } = this.map.getContainer();
    this.root.setAttribute("viewBox", `0 0 ${w} ${h}`);
    this.root.setAttribute("width", String(w));
    this.root.setAttribute("height", String(h));
    if (!this.extent) return;

    const corners = extentCorners(this.extent);
    const tl = project(this.map, corners.topLeft);
    const tr = project(this.map, corners.topRight);
    const br = project(this.map, corners.bottomRight);
    const bl = project(this.map, corners.bottomLeft);
    const points = `${tl.x},${tl.y} ${tr.x},${tr.y} ${br.x},${br.y} ${bl.x},${bl.y}`;
    this.frame.setAttribute("points", points);
    this.mask.setAttribute(
      "d",
      `M0 0H${w}V${h}H0Z M${tl.x} ${tl.y}L${tr.x} ${tr.y}L${br.x} ${br.y}L${bl.x} ${bl.y}Z`
    );

    const center = project(this.map, this.extent.center);
    const [hLine, vLine] = Array.from(
      this.crosshair.children
    ) as SVGLineElement[];
    hLine.setAttribute("x1", String(center.x - 10));
    hLine.setAttribute("y1", String(center.y));
    hLine.setAttribute("x2", String(center.x + 10));
    hLine.setAttribute("y2", String(center.y));
    vLine.setAttribute("x1", String(center.x));
    vLine.setAttribute("y1", String(center.y - 10));
    vLine.setAttribute("x2", String(center.x));
    vLine.setAttribute("y2", String(center.y + 10));

    this.setHandle("topLeft", tl);
    this.setHandle("topRight", tr);
    this.setHandle("bottomRight", br);
    this.setHandle("bottomLeft", bl);
    this.setHandle("move", center);

    const top = project(this.map, extentEdgeMidpoints(this.extent).top);
    const dx = top.x - center.x;
    const dy = top.y - center.y;
    const len = Math.hypot(dx, dy) || 1;
    const rotate = {
      x: top.x + (dx / len) * 22,
      y: top.y + (dy / len) * 22,
    };
    this.rotateStem.setAttribute("x1", String(top.x));
    this.rotateStem.setAttribute("y1", String(top.y));
    this.rotateStem.setAttribute("x2", String(rotate.x));
    this.rotateStem.setAttribute("y2", String(rotate.y));
    this.setHandle("rotate", rotate);
  };

  private setHandle(name: string, point: { x: number; y: number }): void {
    const handle = this.handles[name];
    handle.setAttribute("cx", String(point.x));
    handle.setAttribute("cy", String(point.y));
  }
}
