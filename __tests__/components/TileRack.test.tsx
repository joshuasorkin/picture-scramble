import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import Tile from "@/components/game/Tile";
import TileRack from "@/components/game/TileRack";

describe("Tile", () => {
  it("renders the character", () => {
    const { container } = render(
      <svg>
        <Tile
          char="A"
          x={0}
          y={0}
          width={40}
          bevelRadius={10}
          isMismatch={false}
          isDragging={false}
          fontSize={20}
          onDragStart={vi.fn()}
        />
      </svg>
    );

    const text = container.querySelector(".tile-text");
    expect(text).toBeTruthy();
    expect(text?.textContent).toBe("A");
  });

  it("applies mismatch class when isMismatch is true", () => {
    const { container } = render(
      <svg>
        <Tile
          char="B"
          x={0}
          y={0}
          width={40}
          bevelRadius={10}
          isMismatch={true}
          isDragging={false}
          fontSize={20}
          onDragStart={vi.fn()}
        />
      </svg>
    );

    const tile = container.querySelector(".tile-mismatch");
    expect(tile).toBeTruthy();
  });

  it("does not apply mismatch class when isMismatch is false", () => {
    const { container } = render(
      <svg>
        <Tile
          char="C"
          x={0}
          y={0}
          width={40}
          bevelRadius={10}
          isMismatch={false}
          isDragging={false}
          fontSize={20}
          onDragStart={vi.fn()}
        />
      </svg>
    );

    const tile = container.querySelector(".tile-mismatch");
    expect(tile).toBeNull();
  });
});

describe("TileRack", () => {
  function renderRack(scramble: string, mismatches: number[]) {
    const imageRef = { current: null };
    return render(
      <TileRack
        scramble={scramble}
        mismatches={mismatches}
        onRackStringChange={vi.fn()}
        onSubmit={vi.fn()}
        onAutoSubmit={vi.fn()}
        disabled={false}
        imageRef={imageRef}
      />
    );
  }

  // Tile letters from left to right, with whether each is marked wrong
  function tileStates(container: HTMLElement) {
    return [...container.querySelectorAll("g.tile")].map((g) => ({
      letter: g.textContent,
      wrong: g.classList.contains("tile-mismatch"),
    }));
  }

  it("marks a wrong first letter on the leftmost tile", () => {
    const { container } = renderRack("abcd", [0]);
    expect(tileStates(container).map((t) => t.wrong)).toEqual([true, false, false, false]);
  });

  it("marks a Hebrew word's wrong first letter on the rightmost tile", () => {
    // Tiles left to right: ם ו ל ש, which reads שלום right to left
    const { container } = renderRack("םולש", [0]);
    expect(tileStates(container)).toEqual([
      { letter: "ם", wrong: false },
      { letter: "ו", wrong: false },
      { letter: "ל", wrong: false },
      { letter: "ש", wrong: true },
    ]);
  });

  it("reports the rack in reading order", () => {
    const onRackStringChange = vi.fn();
    render(
      <TileRack
        scramble="םולש"
        mismatches={[]}
        onRackStringChange={onRackStringChange}
        onSubmit={vi.fn()}
        onAutoSubmit={vi.fn()}
        disabled={false}
        imageRef={{ current: null }}
      />
    );
    expect(onRackStringChange).toHaveBeenLastCalledWith("שלום");
  });
});
