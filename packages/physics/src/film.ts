import { wrap } from "./loop";
import { clamp } from "@soap/shared";

const CELL = 0.5;

/** Soap left on the road, from 0 for clean to 1 for fully coated.
 * Cells follow the road's distance and offset, like collisions do. */
export class Film {
  readonly rows: number;
  readonly cols: number;
  readonly cells: Float32Array;
  private readonly rowLength: number;

  constructor(
    readonly length: number,
    readonly width: number,
    /** Scales everything that is left on the road. */
    private readonly strength = 1,
  ) {
    this.rows = Math.round(length / CELL);
    // Whole groups of four keep each texture row aligned for the GPU.
    this.cols = Math.round(width / CELL / 4) * 4;
    this.rowLength = length / this.rows;
    this.cells = new Float32Array(this.rows * this.cols);
  }

  sample(distance: number, offset: number) {
    const y = wrap(distance, this.length) / this.rowLength - 0.5;
    const x = clamp(
      ((offset + this.width / 2) / this.width) * this.cols - 0.5,
      0,
      this.cols - 1,
    );
    const row = Math.floor(y),
      col = Math.min(this.cols - 2, Math.floor(x));
    const v = y - row,
      u = x - col;
    const a = wrap(row, this.rows) * this.cols + col;
    const b = wrap(row + 1, this.rows) * this.cols + col;
    const { cells } = this;
    return (
      (cells[a]! * (1 - u) + cells[a + 1]! * u) * (1 - v) +
      (cells[b]! * (1 - u) + cells[b + 1]! * u) * v
    );
  }

  /** Coat a strip `half` metres either side of the offset. `amount` is what
   * one full pass leaves, whatever the speed. */
  smear(
    distance: number,
    offset: number,
    half: number,
    travelled: number,
    amount: number,
  ) {
    const row = Math.floor(wrap(distance, this.length) / this.rowLength);
    const start = (row % this.rows) * this.cols;
    const share = (amount * this.strength * travelled) / this.rowLength;
    const scale = this.cols / this.width;
    const from = Math.max(
      0,
      Math.floor((offset - half + this.width / 2) * scale),
    );
    const to = Math.min(
      this.cols - 1,
      Math.floor((offset + half + this.width / 2) * scale),
    );
    for (let i = start + from; i <= start + to; i++)
      this.cells[i] = Math.min(1, this.cells[i]! + share);
  }
}
