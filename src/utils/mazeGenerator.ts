export interface Cell {
  x: number;
  y: number;
  walls: {
    top: boolean;
    right: boolean;
    bottom: boolean;
    left: boolean;
  };
  visited: boolean;
}

export interface Maze {
  width: number;
  height: number;
  cells: Cell[][];
  cellSize: number;
}

export function generateMaze(width: number, height: number, cellSize: number): Maze {
  // Initialize grid
  const cells: Cell[][] = [];
  for (let y = 0; y < height; y++) {
    cells[y] = [];
    for (let x = 0; x < width; x++) {
      cells[y][x] = {
        x,
        y,
        walls: {
          top: true,
          right: true,
          bottom: true,
          left: true,
        },
        visited: false,
      };
    }
  }

  // Recursive backtracking algorithm
  const stack: Cell[] = [];
  const startCell = cells[0][0];
  startCell.visited = true;
  stack.push(startCell);

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const neighbors = getUnvisitedNeighbors(current, cells, width, height);

    if (neighbors.length > 0) {
      // Choose random neighbor
      const next = neighbors[Math.floor(Math.random() * neighbors.length)];
      
      // Remove wall between current and next
      removeWall(current, next);
      
      next.visited = true;
      stack.push(next);
    } else {
      stack.pop();
    }
  }

  return {
    width,
    height,
    cells,
    cellSize,
  };
}

function getUnvisitedNeighbors(cell: Cell, cells: Cell[][], width: number, height: number): Cell[] {
  const neighbors: Cell[] = [];
  const { x, y } = cell;

  // Top
  if (y > 0 && !cells[y - 1][x].visited) {
    neighbors.push(cells[y - 1][x]);
  }
  // Right
  if (x < width - 1 && !cells[y][x + 1].visited) {
    neighbors.push(cells[y][x + 1]);
  }
  // Bottom
  if (y < height - 1 && !cells[y + 1][x].visited) {
    neighbors.push(cells[y + 1][x]);
  }
  // Left
  if (x > 0 && !cells[y][x - 1].visited) {
    neighbors.push(cells[y][x - 1]);
  }

  return neighbors;
}

function removeWall(current: Cell, next: Cell): void {
  const dx = next.x - current.x;
  const dy = next.y - current.y;

  if (dx === 1) {
    current.walls.right = false;
    next.walls.left = false;
  } else if (dx === -1) {
    current.walls.left = false;
    next.walls.right = false;
  } else if (dy === 1) {
    current.walls.bottom = false;
    next.walls.top = false;
  } else if (dy === -1) {
    current.walls.top = false;
    next.walls.bottom = false;
  }
}

