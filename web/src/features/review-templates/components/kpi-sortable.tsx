"use client";

import type { ReactNode } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type Modifier } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVerticalIcon } from "lucide-react";

/** Cards move up and down only. */
const vertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

interface KpiSortableProps {
  ids: string[];
  /** The name of a card for the announcements, from its id. */
  nameOf: (id: string) => string;
  onMove: (from: string, to: string) => void;
  children: ReactNode;
}

/** The indicator cards, dragged with a pointer or a keyboard, as the behavioral builder does. */
export function KpiSortable({ ids, nameOf, onMove, children }: KpiSortableProps) {
  const sensors = useSensors(
    // A few pixels first, so a click on the grip is not a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const name = (id: unknown) => nameOf(String(id));

  return (
    <DndContext
      // A fixed id: the server and the browser must write the same one.
      id="kpi-builder"
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[vertical]}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${name(active.id)}.`,
          onDragOver: ({ over }) => (over ? `Over ${name(over.id)}.` : undefined),
          onDragEnd: ({ over }) => (over ? `Dropped on ${name(over.id)}.` : "Dropped where it was."),
          onDragCancel: ({ active }) => `Moving ${name(active.id)} is cancelled.`,
        },
      }}
      onDragEnd={({ active, over }) => {
        if (over && over.id !== active.id) onMove(String(active.id), String(over.id));
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

/** One card that can be dragged: its box, and the grip that starts the drag. */
export function useSortableIndicator(id: string, label: string) {
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id });
  return {
    box: { ref: setNodeRef, style: { transform: CSS.Translate.toString(transform), transition } },
    boxClass: `motion-reduce:transition-none! ${isDragging ? "relative z-10 opacity-90 shadow-pms-float" : ""}`,
    grip: (
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={label}
        className="grid h-pms-touch w-6 shrink-0 cursor-grab touch-none place-items-center rounded-pms-control text-muted-foreground active:cursor-grabbing"
      >
        <GripVerticalIcon aria-hidden="true" className="size-4" />
      </button>
    ),
  };
}
