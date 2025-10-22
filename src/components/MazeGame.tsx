import { useEffect, useRef, useState } from "react";
import { generateMaze, Maze } from "../utils/mazeGenerator";
import bitcoinImg from "../assets/Bitcoin.svg.webp";
import solanaImg from "../assets/solana.png";
import trumpImg from "../assets/trump.png";
import aocImg from "../assets/aoc.webp";
import vanceImg from "../assets/vance.webp";
import charlieKirkImg from "../assets/charliekirk.png";
import liberalImg from "../assets/liberal.jpeg";
import balajiImg from "../assets/balaji.png";
import forestCityImg from "../assets/forestcity.jpg";

interface Player {
  x: number;
  y: number;
  angle: number;
}

interface Collectible {
  x: number;
  y: number;
  collected: boolean;
  isSolana?: boolean;
}

interface Portal {
  x: number;
  y: number;
  active: boolean;
}

interface Harasser {
  name: string;
  x: number;
  y: number;
  isActive: boolean;
  spawnX: number;
  spawnY: number;
  speed: number;
  image: HTMLImageElement | null;
}

interface PenaltyEffect {
  type: "steal" | "reverse" | "dim" | "chaos" | "damage";
  duration: number;
  startTime: number;
}

const MazeGame = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [maze, setMaze] = useState<Maze | null>(null);
  const [bitcoins, setBitcoins] = useState<Collectible[]>([]);
  const [portal, setPortal] = useState<Portal>({ x: 0, y: 0, active: false });
  const [collectedCount, setCollectedCount] = useState(0);
  const [gameWon, setGameWon] = useState(false);
  const [gameLost, setGameLost] = useState(false);
  const [canvasSize, setCanvasSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  });
  const [activePenalties, setActivePenalties] = useState<PenaltyEffect[]>([]);
  const [health, setHealth] = useState(100);
  const [jumpScareActive, setJumpScareActive] = useState(false);
  const [jumpScareImage, setJumpScareImage] = useState<string | null>(null);
  const playerRef = useRef<Player>({ x: 50, y: 50, angle: 0 });
  const harassersRef = useRef<Harasser[]>([]);
  const keysRef = useRef<{ [key: string]: boolean }>({});
  const mouseRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const animationFrameRef = useRef<number>();
  const imagesLoadedRef = useRef(false);

  // Game settings - Smaller and more compact
  const CELL_SIZE = 280;
  const MAZE_WIDTH = 4;
  const MAZE_HEIGHT = 4;
  const PLAYER_SPEED = 10;
  const PLAYER_RADIUS = 55;
  const FLASHLIGHT_RADIUS = 900;
  const FLASHLIGHT_ANGLE = Math.PI / 2; // Very wide cone
  const BITCOIN_COUNT = 2;
  const SOLANA_COUNT = 1;
  const COIN_SIZE = 100;
  const PORTAL_RADIUS = 180;
  const COLLECT_DISTANCE = 110;
  const HARASSER_SIZE = 120;
  const HARASSER_ACTIVATION_DISTANCE = 550;
  const HARASSER_VISIBILITY_DISTANCE = 900;
  const HARASSER_CATCH_DISTANCE = 85;

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      setCanvasSize({ width: window.innerWidth, height: window.innerHeight });
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    console.log("🎮 Initializing game...");

    // Load images
    const loadImage = (src: string): Promise<HTMLImageElement> => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });
    };

    Promise.all([
      loadImage(trumpImg),
      loadImage(aocImg),
      loadImage(vanceImg),
      loadImage(charlieKirkImg),
      loadImage(liberalImg),
    ]).then(([trumpImage, aocImage, vanceImage, charlieImage, liberalImage]) => {
      imagesLoadedRef.current = true;

      // Initialize harassers with MUCH slower speeds for tiny maze
      const harasserConfigs = [
        { name: "Trump", image: trumpImage, speed: 4 },
        { name: "AOC", image: aocImage, speed: 3 },
        { name: "Vance", image: vanceImage, speed: 3.5 },
        { name: "Charlie Kirk", image: charlieImage, speed: 4.5 },
        { name: "Liberal", image: liberalImage, speed: 3.5 },
      ];

      const newHarassers: Harasser[] = [];
      // Position harassers in corners and sides for 4x4 maze
      const positions = [
        { x: 0, y: 0 }, // Top-left corner
        { x: MAZE_WIDTH - 1, y: 0 }, // Top-right corner
        { x: 0, y: MAZE_HEIGHT - 1 }, // Bottom-left corner
        { x: MAZE_WIDTH - 1, y: MAZE_HEIGHT - 1 }, // Bottom-right corner
        { x: Math.floor(MAZE_WIDTH / 2), y: MAZE_HEIGHT - 1 }, // Bottom center
      ];

      harasserConfigs.forEach((config, i) => {
        const spawnX = positions[i].x * CELL_SIZE + CELL_SIZE / 2;
        const spawnY = positions[i].y * CELL_SIZE + CELL_SIZE / 2;
        newHarassers.push({
          name: config.name,
          x: spawnX,
          y: spawnY,
          isActive: false,
          spawnX,
          spawnY,
          speed: config.speed,
          image: config.image,
        });
      });

      harassersRef.current = newHarassers;
      console.log("🚨 Harassers spawned:", newHarassers.map((h) => h.name).join(", "));
    });

    // Generate maze
    const newMaze = generateMaze(MAZE_WIDTH, MAZE_HEIGHT, CELL_SIZE);
    console.log("🗺️ Maze generated:", newMaze);
    setMaze(newMaze);

    // Set initial player position to center of first cell
    playerRef.current = {
      x: CELL_SIZE / 2,
      y: CELL_SIZE / 2,
      angle: 0,
    };
    console.log("👤 Player initialized at:", playerRef.current);

    // Generate bitcoin and solana positions randomly in maze
    const newCoins: Collectible[] = [];
    const usedCells = new Set<string>();
    usedCells.add("0,0"); // Don't spawn on player start

    // Add Bitcoins
    for (let i = 0; i < BITCOIN_COUNT; i++) {
      let cellX, cellY;
      do {
        cellX = Math.floor(Math.random() * MAZE_WIDTH);
        cellY = Math.floor(Math.random() * MAZE_HEIGHT);
      } while (usedCells.has(`${cellX},${cellY}`));

      usedCells.add(`${cellX},${cellY}`);
      newCoins.push({
        x: cellX * CELL_SIZE + CELL_SIZE / 2,
        y: cellY * CELL_SIZE + CELL_SIZE / 2,
        collected: false,
        isSolana: false,
      });
    }

    // Add Solana traps
    for (let i = 0; i < SOLANA_COUNT; i++) {
      let cellX, cellY;
      do {
        cellX = Math.floor(Math.random() * MAZE_WIDTH);
        cellY = Math.floor(Math.random() * MAZE_HEIGHT);
      } while (usedCells.has(`${cellX},${cellY}`));

      usedCells.add(`${cellX},${cellY}`);
      newCoins.push({
        x: cellX * CELL_SIZE + CELL_SIZE / 2,
        y: cellY * CELL_SIZE + CELL_SIZE / 2,
        collected: false,
        isSolana: true,
      });
    }

    setBitcoins(newCoins);
    console.log("₿ Bitcoins spawned:", BITCOIN_COUNT, "| ☠️ Solana traps:", SOLANA_COUNT);

    // Generate portal position in the CENTER of the maze
    const portalX = Math.floor(MAZE_WIDTH / 2);
    const portalY = Math.floor(MAZE_HEIGHT / 2);

    setPortal({
      x: portalX * CELL_SIZE + CELL_SIZE / 2,
      y: portalY * CELL_SIZE + CELL_SIZE / 2,
      active: false,
    });
    console.log("🏙️ Forest City portal placed at CENTER:", portalX, portalY);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas || !maze) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      console.log("❌ Failed to get canvas context!");
      return;
    }

    console.log("✅ Starting game loop!");

    // Handle keyboard input
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };

    // Handle mouse movement
    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    canvas.addEventListener("mousemove", handleMouseMove);

    // Game loop
    const gameLoop = () => {
      updatePlayer();
      render(ctx, canvas);
      animationFrameRef.current = requestAnimationFrame(gameLoop);
    };

    gameLoop();

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      canvas.removeEventListener("mousemove", handleMouseMove);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [maze]);

  const applyHarassmentPenalty = (harasserName: string) => {
    const currentTime = Date.now();

    // JUMP SCARE! Flash the harasser's image full screen
    const harasserImageMap: { [key: string]: string } = {
      Trump: trumpImg,
      AOC: aocImg,
      Vance: vanceImg,
      "Charlie Kirk": charlieKirkImg,
      Liberal: liberalImg,
    };

    setJumpScareImage(harasserImageMap[harasserName]);
    setJumpScareActive(true);

    // Remove jump scare after 500ms
    setTimeout(() => {
      setJumpScareActive(false);
      setJumpScareImage(null);
    }, 500);

    switch (harasserName) {
      case "Trump":
        // Trump steals a Bitcoin
        console.log("💰 Trump stole a Bitcoin!");
        setCollectedCount((prev) => Math.max(0, prev - 1));
        setActivePenalties((prev) => [
          ...prev,
          {
            type: "steal",
            duration: 3000,
            startTime: currentTime,
          },
        ]);
        break;

      case "AOC":
        // AOC reverses controls
        console.log("🔄 AOC reversed your controls!");
        setActivePenalties((prev) => [
          ...prev,
          {
            type: "reverse",
            duration: 4000,
            startTime: currentTime,
          },
        ]);
        break;

      case "Vance":
        // Vance dims flashlight
        console.log("💡 Vance dimmed your flashlight!");
        setActivePenalties((prev) => [
          ...prev,
          {
            type: "dim",
            duration: 5000,
            startTime: currentTime,
          },
        ]);
        break;

      case "Charlie Kirk":
        // Charlie Kirk causes chaos
        console.log("🌀 Charlie Kirk is causing chaos!");
        setActivePenalties((prev) => [
          ...prev,
          {
            type: "chaos",
            duration: 4000,
            startTime: currentTime,
          },
        ]);
        break;

      case "Liberal":
        // Liberal reverses controls AND dims flashlight (double penalty!)
        console.log("🔴 Liberal hit you with a double penalty!");
        setActivePenalties((prev) => [
          ...prev,
          {
            type: "reverse",
            duration: 3000,
            startTime: currentTime,
          },
          {
            type: "dim",
            duration: 3000,
            startTime: currentTime,
          },
        ]);
        break;
    }
  };

  const updatePlayer = () => {
    if (!maze) return;

    const player = playerRef.current;
    const keys = keysRef.current;

    // Calculate angle based on mouse position
    const canvas = canvasRef.current;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;

      player.angle = Math.atan2(mouseRef.current.y - centerY, mouseRef.current.x - centerX);
    }

    // Check for active penalties and adjust behavior
    const hasReverse = activePenalties.some((p) => p.type === "reverse");
    const hasChaos = activePenalties.some((p) => p.type === "chaos");
    const currentTime = Date.now();

    // Remove expired penalties
    setActivePenalties((prev) => prev.filter((p) => currentTime - p.startTime < p.duration));

    // Calculate movement direction
    let dx = 0;
    let dy = 0;

    if (keys["w"]) dy -= 1;
    if (keys["s"]) dy += 1;
    if (keys["a"]) dx -= 1;
    if (keys["d"]) dx += 1;

    // Apply reverse controls penalty (AOC effect)
    if (hasReverse) {
      dx *= -1;
      dy *= -1;
    }

    // Apply chaos penalty (Charlie Kirk effect)
    if (hasChaos) {
      const chaos = Math.sin(currentTime * 0.01) * 0.5;
      dx += chaos;
      dy += Math.cos(currentTime * 0.01) * 0.5;
    }

    // Normalize diagonal movement
    if (dx !== 0 && dy !== 0) {
      dx *= 0.707; // 1/sqrt(2)
      dy *= 0.707;
    }

    // Apply movement
    const newX = player.x + dx * PLAYER_SPEED;
    const newY = player.y + dy * PLAYER_SPEED;

    // Check collision with walls
    if (!checkCollision(newX, player.y)) {
      player.x = newX;
    }
    if (!checkCollision(player.x, newY)) {
      player.y = newY;
    }

    // Check coin collection (Bitcoin and Solana)
    bitcoins.forEach((coin) => {
      if (!coin.collected) {
        const dist = Math.hypot(player.x - coin.x, player.y - coin.y);
        if (dist < COLLECT_DISTANCE) {
          coin.collected = true;

          if (coin.isSolana) {
            // Solana penalty - lose health
            console.log("☠️ Hit Solana! Losing health...");
            setHealth((prev) => {
              const newHealth = Math.max(0, prev - 20);
              if (newHealth === 0) {
                setGameLost(true);
              }
              return newHealth;
            });
            setActivePenalties((prev) => [
              ...prev,
              {
                type: "damage",
                duration: 2000,
                startTime: Date.now(),
              },
            ]);
          } else {
            // Bitcoin collected - stop all harassers temporarily
            console.log("₿ Bitcoin collected!");
            harassersRef.current.forEach((h) => (h.isActive = false));

            setCollectedCount((prev) => {
              const newCount = prev + 1;
              console.log(`Progress: ${newCount}/${BITCOIN_COUNT}`);

              // Activate portal when all bitcoins collected
              if (newCount === BITCOIN_COUNT) {
                console.log("🏙️ All Bitcoins collected! Forest City portal activated!");
                console.log("Portal location:", portal.x, portal.y);
                setPortal((p) => {
                  console.log("Setting portal active to true");
                  return { ...p, active: true };
                });
              }
              return newCount;
            });
          }
        }
      }
    });

    // Update harassers
    harassersRef.current.forEach((harasser) => {
      const distToSpawn = Math.hypot(player.x - harasser.spawnX, player.y - harasser.spawnY);

      // Activate harasser when player gets close
      if (!harasser.isActive && distToSpawn < HARASSER_ACTIVATION_DISTANCE) {
        harasser.isActive = true;
        console.log(`🚨 ${harasser.name} activated!`);
      }

      // Harasser chases player if active
      if (harasser.isActive) {
        const dx = player.x - harasser.x;
        const dy = player.y - harasser.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 0) {
          // Move harasser towards player (can pass through walls like ghosts)
          harasser.x += (dx / dist) * harasser.speed;
          harasser.y += (dy / dist) * harasser.speed;
        }

        // Check if harasser caught player
        if (dist < HARASSER_CATCH_DISTANCE) {
          harasser.isActive = false; // Deactivate after catching
          applyHarassmentPenalty(harasser.name);
        }
      }
    });

    // Check portal entry
    if (portal.active) {
      const dist = Math.hypot(player.x - portal.x, player.y - portal.y);
      if (dist < PORTAL_RADIUS + PLAYER_RADIUS) {
        console.log("🎉 You won! Entering Balaji's Network School!");
        setGameWon(true);
      }
    }
  };

  const checkCollision = (x: number, y: number): boolean => {
    if (!maze) return false;

    // Get cell coordinates
    const cellX = Math.floor(x / CELL_SIZE);
    const cellY = Math.floor(y / CELL_SIZE);

    // Check bounds
    if (cellX < 0 || cellX >= maze.width || cellY < 0 || cellY >= maze.height) {
      return true;
    }

    const cell = maze.cells[cellY][cellX];
    const localX = x - cellX * CELL_SIZE;
    const localY = y - cellY * CELL_SIZE;

    // Check collision with walls
    const buffer = PLAYER_RADIUS;

    if (cell.walls.top && localY < buffer) return true;
    if (cell.walls.bottom && localY > CELL_SIZE - buffer) return true;
    if (cell.walls.left && localX < buffer) return true;
    if (cell.walls.right && localX > CELL_SIZE - buffer) return true;

    return false;
  };

  const render = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement) => {
    if (!maze) {
      return;
    }

    const player = playerRef.current;
    
    // Debug portal state every few frames
    if (Math.random() < 0.01) {
      console.log("🔍 Portal state:", portal, "Collected:", collectedCount, "/", BITCOIN_COUNT);
    }

    // Calculate camera offset (center on player)
    const cameraX = canvas.width / 2 - player.x;
    const cameraY = canvas.height / 2 - player.y;

    // Clear canvas with black
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Save context for camera transform
    ctx.save();
    ctx.translate(cameraX, cameraY);

    // Create flashlight gradient (apply dim penalty if active)
    const hasDim = activePenalties.some((p) => p.type === "dim");
    const flashlightRadius = hasDim ? FLASHLIGHT_RADIUS * 0.5 : FLASHLIGHT_RADIUS;
    const flashlightIntensity = hasDim ? 0.5 : 0.9;

    const gradient = ctx.createRadialGradient(
      player.x,
      player.y,
      0,
      player.x,
      player.y,
      flashlightRadius
    );
    gradient.addColorStop(0, `rgba(255, 255, 220, ${flashlightIntensity})`);
    gradient.addColorStop(0.5, `rgba(255, 255, 220, ${flashlightIntensity * 0.4})`);
    gradient.addColorStop(1, "rgba(255, 255, 220, 0)");

    // Create clipping path for flashlight cone
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.arc(
      player.x,
      player.y,
      flashlightRadius,
      player.angle - FLASHLIGHT_ANGLE / 2,
      player.angle + FLASHLIGHT_ANGLE / 2
    );
    ctx.closePath();
    ctx.clip();

    // Draw maze walls within flashlight
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 15;

    for (let y = 0; y < maze.height; y++) {
      for (let x = 0; x < maze.width; x++) {
        const cell = maze.cells[y][x];
        const cellX = x * CELL_SIZE;
        const cellY = y * CELL_SIZE;

        // Only draw cells near the player
        const dist = Math.hypot(cellX + CELL_SIZE / 2 - player.x, cellY + CELL_SIZE / 2 - player.y);
        if (dist > FLASHLIGHT_RADIUS + CELL_SIZE) continue;

        if (cell.walls.top) {
          ctx.beginPath();
          ctx.moveTo(cellX, cellY);
          ctx.lineTo(cellX + CELL_SIZE, cellY);
          ctx.stroke();
        }
        if (cell.walls.right) {
          ctx.beginPath();
          ctx.moveTo(cellX + CELL_SIZE, cellY);
          ctx.lineTo(cellX + CELL_SIZE, cellY + CELL_SIZE);
          ctx.stroke();
        }
        if (cell.walls.bottom) {
          ctx.beginPath();
          ctx.moveTo(cellX, cellY + CELL_SIZE);
          ctx.lineTo(cellX + CELL_SIZE, cellY + CELL_SIZE);
          ctx.stroke();
        }
        if (cell.walls.left) {
          ctx.beginPath();
          ctx.moveTo(cellX, cellY);
          ctx.lineTo(cellX, cellY + CELL_SIZE);
          ctx.stroke();
        }
      }
    }

    // Add flashlight gradient effect
    ctx.fillStyle = gradient;
    ctx.fillRect(
      player.x - flashlightRadius,
      player.y - flashlightRadius,
      flashlightRadius * 2,
      flashlightRadius * 2
    );

    ctx.restore(); // Restore from clip

    // Draw coins (Bitcoin and Solana) using images
    const bitcoinImage = new Image();
    bitcoinImage.src = bitcoinImg;
    const solanaImage = new Image();
    solanaImage.src = solanaImg;

    bitcoins.forEach((coin) => {
      if (!coin.collected) {
        const dist = Math.hypot(coin.x - player.x, coin.y - player.y);
        if (dist < flashlightRadius) {
          const coinImage = coin.isSolana ? solanaImage : bitcoinImage;
          ctx.drawImage(
            coinImage,
            coin.x - COIN_SIZE / 2,
            coin.y - COIN_SIZE / 2,
            COIN_SIZE,
            COIN_SIZE
          );

          // Add glow effect for Solana (warning) - VERY VISIBLE
          if (coin.isSolana) {
            ctx.strokeStyle = "rgba(255, 0, 0, 0.9)";
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.arc(coin.x, coin.y, COIN_SIZE / 2 + 15, 0, Math.PI * 2);
            ctx.stroke();

            // Extra pulsing ring
            const pulseSize = Math.sin(Date.now() * 0.005) * 12;
            ctx.strokeStyle = "rgba(255, 0, 0, 0.5)";
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(coin.x, coin.y, COIN_SIZE / 2 + 30 + pulseSize, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
    });

    // Draw Forest City portal - ALWAYS show location, GLOW when active!
    const time = Date.now() * 0.001;
    
    if (portal.active) {
      console.log("🌟 Portal is ACTIVE at:", portal.x, portal.y, "Player at:", player.x, player.y);
      
      const forestCityImage = new Image();
      forestCityImage.src = forestCityImg;
      const balajiImage = new Image();
      balajiImage.src = balajiImg;

      // SUPER BRIGHT outer glow - visible from ANYWHERE in the maze!
      const outerGlow = ctx.createRadialGradient(
        portal.x, portal.y, PORTAL_RADIUS,
        portal.x, portal.y, PORTAL_RADIUS * 4
      );
      outerGlow.addColorStop(0, 'rgba(0, 255, 100, 1)');
      outerGlow.addColorStop(0.3, 'rgba(0, 255, 100, 0.8)');
      outerGlow.addColorStop(0.6, 'rgba(0, 255, 100, 0.4)');
      outerGlow.addColorStop(1, 'rgba(0, 255, 100, 0)');
      ctx.fillStyle = outerGlow;
      ctx.beginPath();
      ctx.arc(portal.x, portal.y, PORTAL_RADIUS * 4, 0, Math.PI * 2);
      ctx.fill();

      // Animated swirling portal effect - SUPER BRIGHT RINGS
      for (let i = 0; i < 5; i++) {
        ctx.strokeStyle = `rgba(0, 255, 100, ${1 - i * 0.15})`;
        ctx.lineWidth = 15;
        ctx.beginPath();
        ctx.arc(
          portal.x,
          portal.y,
          PORTAL_RADIUS + i * 20 + Math.sin(time * 3 + i) * 12,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }

      // Draw circular Forest City background
      ctx.save();
      ctx.beginPath();
      ctx.arc(portal.x, portal.y, PORTAL_RADIUS, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(
        forestCityImage,
        portal.x - PORTAL_RADIUS,
        portal.y - PORTAL_RADIUS,
        PORTAL_RADIUS * 2,
        PORTAL_RADIUS * 2
      );
      ctx.restore();

      // Draw Balaji in the center
      ctx.drawImage(
        balajiImage,
        portal.x - PORTAL_RADIUS * 0.5,
        portal.y - PORTAL_RADIUS * 0.5,
        PORTAL_RADIUS,
        PORTAL_RADIUS
      );

      // Draw text (BIG AND SUPER GLOWING)
      ctx.fillStyle = "#00ff00";
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 8;
      ctx.font = "bold 48px Arial";
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0, 255, 100, 1)";
      ctx.shadowBlur = 30;
      ctx.strokeText("NETWORK SCHOOL", portal.x, portal.y + PORTAL_RADIUS + 60);
      ctx.fillText("NETWORK SCHOOL", portal.x, portal.y + PORTAL_RADIUS + 60);
      ctx.shadowBlur = 0;
    } else {
      // Show portal location even when inactive (for debugging)
      console.log("Portal inactive at:", portal.x, portal.y);
      ctx.fillStyle = "rgba(128, 128, 128, 0.3)";
      ctx.beginPath();
      ctx.arc(portal.x, portal.y, PORTAL_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(128, 128, 128, 0.5)";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Draw political harassers
    harassersRef.current.forEach((harasser) => {
      const distToHarasser = Math.hypot(harasser.x - player.x, harasser.y - player.y);

      if (distToHarasser < HARASSER_VISIBILITY_DISTANCE && harasser.image) {
        const opacity = Math.max(0, 1 - distToHarasser / HARASSER_VISIBILITY_DISTANCE);

        // Draw red glow effect if harasser is active
        if (harasser.isActive) {
          const glowGradient = ctx.createRadialGradient(
            harasser.x,
            harasser.y,
            0,
            harasser.x,
            harasser.y,
            HARASSER_SIZE * 1.5
          );
          glowGradient.addColorStop(0, `rgba(255, 0, 0, ${opacity * 0.6})`);
          glowGradient.addColorStop(0.5, `rgba(255, 0, 0, ${opacity * 0.3})`);
          glowGradient.addColorStop(1, "rgba(255, 0, 0, 0)");

          ctx.fillStyle = glowGradient;
          ctx.beginPath();
          ctx.arc(harasser.x, harasser.y, HARASSER_SIZE * 1.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Draw harasser image
        ctx.globalAlpha = opacity;
        ctx.drawImage(
          harasser.image,
          harasser.x - HARASSER_SIZE / 2,
          harasser.y - HARASSER_SIZE / 2,
          HARASSER_SIZE,
          HARASSER_SIZE
        );
        ctx.globalAlpha = 1;

        // Draw name label if close and active (HUGE)
        if (harasser.isActive && opacity > 0.5) {
          ctx.fillStyle = `rgba(255, 0, 0, ${opacity})`;
          ctx.strokeStyle = "#000000";
          ctx.lineWidth = 6;
          ctx.font = "bold 36px Arial";
          ctx.textAlign = "center";
          ctx.strokeText(harasser.name, harasser.x, harasser.y + HARASSER_SIZE / 2 + 40);
          ctx.fillText(harasser.name, harasser.x, harasser.y + HARASSER_SIZE / 2 + 40);
        }
      }
    });

    // Draw player
    ctx.fillStyle = "#4CAF50";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Draw direction indicator
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(
      player.x + Math.cos(player.angle) * PLAYER_RADIUS * 1.5,
      player.y + Math.sin(player.angle) * PLAYER_RADIUS * 1.5
    );
    ctx.stroke();

    ctx.restore(); // Restore camera transform
  };

  return (
    <div
      style={{
        position: "relative",
        width: "100vw",
        height: "100vh",
        overflow: "hidden",
        backgroundColor: "#000000",
      }}
    >
      {/* HUD Overlay */}
      <div
        style={{
          position: "absolute",
          top: 30,
          left: 30,
          zIndex: 10,
          color: "#ffffff",
          fontFamily: "Arial, sans-serif",
          textShadow: "3px 3px 6px rgba(0, 0, 0, 0.8)",
        }}
      >
        <h1 style={{ margin: 0, fontSize: "4rem", marginBottom: "20px", fontWeight: "bold" }}>
          Escape to Forest City
        </h1>

        {/* Health Bar */}
        <div style={{ marginBottom: "15px" }}>
          <div style={{ fontSize: "2.2rem", marginBottom: "10px", fontWeight: "bold" }}>
            Health: {health}/100
          </div>
          <div
            style={{
              width: "450px",
              height: "35px",
              backgroundColor: "#333",
              border: "4px solid #fff",
              borderRadius: "8px",
            }}
          >
            <div
              style={{
                width: `${health}%`,
                height: "100%",
                backgroundColor: health > 50 ? "#00ff00" : health > 25 ? "#ffff00" : "#ff0000",
                transition: "width 0.3s, background-color 0.3s",
                borderRadius: "5px",
              }}
            />
          </div>
        </div>

        {/* Bitcoin Counter */}
        <div
          style={{
            fontSize: "3rem",
            display: "flex",
            alignItems: "center",
            gap: "15px",
            fontWeight: "bold",
          }}
        >
          <span style={{ color: "#F7931A" }}>₿</span>
          <span>
            Bitcoins: {collectedCount}/{BITCOIN_COUNT}
          </span>
        </div>

        {/* Active Harassers Warning */}
        {harassersRef.current.some((h) => h.isActive) && !gameLost && (
          <div
            style={{ marginTop: "20px", color: "#ff0000", fontSize: "2.2rem", fontWeight: "bold" }}
          >
            🚨{" "}
            {harassersRef.current
              .filter((h) => h.isActive)
              .map((h) => h.name)
              .join(", ")}{" "}
            hunting!
          </div>
        )}

        {/* Active Penalties */}
        {activePenalties.length > 0 && (
          <div
            style={{ marginTop: "15px", fontSize: "1.8rem", color: "#ffaa00", fontWeight: "bold" }}
          >
            {activePenalties.map((p, i) => (
              <div key={i}>
                {p.type === "reverse" && "🔄 Controls Reversed!"}
                {p.type === "dim" && "💡 Flashlight Dimmed!"}
                {p.type === "chaos" && "🌀 Movement Chaotic!"}
                {p.type === "steal" && "💰 Bitcoin Stolen!"}
                {p.type === "damage" && "☠️ Damaged by Solana!"}
              </div>
            ))}
          </div>
        )}

        {/* Portal Active */}
        {portal.active && !gameWon && (
          <div
            style={{ marginTop: "20px", color: "#00ff00", fontSize: "2.5rem", fontWeight: "bold" }}
          >
            🏙️ Network School Portal is OPEN!
          </div>
        )}
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 40,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 10,
          color: "#cccccc",
          fontSize: "2rem",
          textAlign: "center",
          textShadow: "4px 4px 8px rgba(0, 0, 0, 0.9)",
          fontWeight: "bold",
        }}
      >
        <p style={{ margin: 0 }}>WASD to move • Mouse to aim flashlight</p>
      </div>

      {/* Game Lost Screen */}
      {gameLost && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "100%",
            height: "100%",
            backgroundColor: "rgba(139, 0, 0, 0.95)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
            color: "#ffffff",
            fontFamily: "Arial, sans-serif",
          }}
        >
          <h1
            style={{ fontSize: "6rem", margin: "0 0 30px 0", color: "#ff0000", fontWeight: "bold" }}
          >
            💀 GAME OVER 💀
          </h1>
          <h2 style={{ fontSize: "3.5rem", margin: "0 0 40px 0", fontWeight: "bold" }}>
            {health === 0 ? "Destroyed by Solana!" : "Caught by political extremists!"}
          </h2>
          <div style={{ fontSize: "2.2rem", color: "#ffcccc", fontWeight: "bold" }}>
            You collected {collectedCount}/{BITCOIN_COUNT} Bitcoins
          </div>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: "40px",
              padding: "20px 40px",
              fontSize: "2.2rem",
              backgroundColor: "#ff0000",
              color: "#ffffff",
              border: "none",
              borderRadius: "15px",
              cursor: "pointer",
              fontWeight: "bold",
            }}
          >
            Try Again
          </button>
        </div>
      )}

      {/* Win Screen - FOREST CITY + BALAJI + NETWORK SCHOOL CONFETTI */}
      {gameWon && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            zIndex: 100,
            overflow: "hidden",
          }}
        >
          {/* Forest City Background - Full Screen */}
          <img
            src={forestCityImg}
            alt="Forest City"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter: "brightness(0.8)",
            }}
          />

          {/* Balaji Center - Large */}
          <img
            src={balajiImg}
            alt="Balaji"
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: "320px",
              height: "320px",
              objectFit: "cover",
              borderRadius: "50%",
              border: "8px solid #00ff00",
              boxShadow: "0 0 40px rgba(0, 255, 0, 0.8)",
              animation: "fadeInScale 1s ease-out",
              zIndex: 2,
            }}
          />

          {/* Network School Confetti */}
          {[...Array(30)].map((_, i) => {
            const left = Math.random() * 100;
            const delay = Math.random() * 2;
            const duration = 3 + Math.random() * 2;
            const confettiItems = ["🏫", "🌐", "₿", "🏙️", "🚀", "💻", "🎓", "NS", "🔗"];
            const item = confettiItems[Math.floor(Math.random() * confettiItems.length)];
            
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  top: "-50px",
                  left: `${left}%`,
                  fontSize: "2.5rem",
                  fontWeight: "bold",
                  color: i % 3 === 0 ? "#00ff00" : i % 3 === 1 ? "#F7931A" : "#ffffff",
                  animation: `fall ${duration}s linear ${delay}s infinite`,
                  textShadow: "2px 2px 4px rgba(0,0,0,0.8)",
                  zIndex: 1,
                }}
              >
                {item}
              </div>
            );
          })}

          {/* Victory Text Overlay */}
          <div
            style={{
              position: "absolute",
              top: "10%",
              left: "50%",
              transform: "translateX(-50%)",
              textAlign: "center",
              zIndex: 3,
            }}
          >
            <h1
              style={{
                fontSize: "5.5rem",
                margin: "0 0 20px 0",
                color: "#00ff00",
                fontWeight: "bold",
                textShadow: "4px 4px 8px rgba(0,0,0,0.9), 0 0 30px rgba(0,255,0,0.8)",
                animation: "pulse 2s ease-in-out infinite",
              }}
            >
              🎉 WELCOME! 🎉
            </h1>
            <h2
              style={{
                fontSize: "3rem",
                margin: 0,
                color: "#ffffff",
                fontWeight: "bold",
                textShadow: "3px 3px 6px rgba(0,0,0,0.9)",
              }}
            >
              Network School
            </h2>
          </div>

          {/* Bottom Text */}
          <div
            style={{
              position: "absolute",
              bottom: "15%",
              left: "50%",
              transform: "translateX(-50%)",
              textAlign: "center",
              zIndex: 3,
            }}
          >
            <div
              style={{
                fontSize: "2.2rem",
                color: "#F7931A",
                fontWeight: "bold",
                marginBottom: "15px",
                textShadow: "3px 3px 6px rgba(0,0,0,0.9)",
              }}
            >
              You collected all {BITCOIN_COUNT} Bitcoins! ₿
            </div>
            <div
              style={{
                fontSize: "1.8rem",
                color: "#ffffff",
                fontWeight: "bold",
                marginBottom: "25px",
                textShadow: "2px 2px 4px rgba(0,0,0,0.9)",
              }}
            >
              You escaped to Forest City!
            </div>
            <button
              onClick={() => window.location.reload()}
              style={{
                padding: "20px 40px",
                fontSize: "2rem",
                backgroundColor: "#00ff00",
                color: "#000000",
                border: "none",
                borderRadius: "12px",
                cursor: "pointer",
                fontWeight: "bold",
                boxShadow: "0 0 30px rgba(0,255,0,0.6)",
              }}
            >
              Play Again
            </button>
          </div>
        </div>
      )}

      {/* JUMP SCARE - Full screen flash when caught */}
      {jumpScareActive && jumpScareImage && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            zIndex: 9999,
            backgroundColor: "#000000",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            animation: "flashScare 0.5s ease-in-out",
          }}
        >
          <img
            src={jumpScareImage}
            alt="JUMP SCARE!"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter: "brightness(1.2) contrast(1.5) saturate(1.3)",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              fontSize: "15rem",
              fontWeight: "bold",
              color: "#ff0000",
              textShadow: "0 0 40px #ff0000, 0 0 80px #ff0000",
              animation: "pulse 0.2s infinite",
            }}
          >
            ⚠️
          </div>
        </div>
      )}

      <canvas
        ref={canvasRef}
        width={canvasSize.width}
        height={canvasSize.height}
        style={{
          display: "block",
          cursor: "none",
        }}
      />

      {/* CSS Animations */}
      <style>{`
        @keyframes flashScare {
          0% { opacity: 0; transform: scale(0.5); }
          50% { opacity: 1; transform: scale(1.1); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes pulse {
          0%, 100% { transform: translate(-50%, -50%) scale(1); }
          50% { transform: translate(-50%, -50%) scale(1.2); }
        }
        @keyframes fall {
          0% { 
            transform: translateY(-50px) rotate(0deg); 
            opacity: 1;
          }
          100% { 
            transform: translateY(100vh) rotate(360deg); 
            opacity: 0.8;
          }
        }
        @keyframes fadeInScale {
          0% { 
            opacity: 0; 
            transform: translate(-50%, -50%) scale(0.5);
          }
          100% { 
            opacity: 1; 
            transform: translate(-50%, -50%) scale(1);
          }
        }
      `}</style>
    </div>
  );
};

export default MazeGame;
