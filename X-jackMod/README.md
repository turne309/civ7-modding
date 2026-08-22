"""
Six-Leaf Clover v2 - "Pangaea Shattered"

One master continent is generated with 6-fold rotational symmetry, then cut
into a central core plus six wedges along jagged fracture lines. The wedges
drift outward. Because every wedge is the same 60-degree sector of a
rotationally symmetric field, all six are identical in content - and because
they were literally one landmass, their coastlines still jigsaw together.

Each wedge carries a full mix of biomes (tundra / plains / grassland / desert /
tropical) driven by two noise fields sampled in wedge-local coordinates.

This is a preview renderer. It ports the geometry from clover-map.js exactly.
"""
import math
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import RegularPolygon
from matplotlib.collections import PatchCollection
from matplotlib.lines import Line2D

# ------------------------------------------------------------------ config
CFG = dict(
    # MUST be a circle, not an ellipse. Equal angular slices of an ellipse
    # cover unequal numbers of grid cells, which silently destroys the
    # six-way symmetry. discRadius is in tiles, applied to both axes.
    discRadius=22,
    coreFraction=0.34,   # inner fraction of the disc that stays as the centre
    driftDistance=9,     # how far each wedge slides outward
    fractureJitter=0.16, # wiggle on the cut lines (0 = clean pie slices)
    rimNoise=0.12,       # wobble on the outer coastline
    minFragment=12,      # detached scraps smaller than this get drowned
    seamOceanCols=5,
    polarRows=2,
    mountainThreshold=0.70,
    hillThreshold=0.60,
)

WATER, FLAT, HILL, MOUNTAIN = 0, 1, 2, 3
TUNDRA, PLAINS, GRASSLAND, DESERT, TROPICAL = 0, 1, 2, 3, 4
BIOME_NAMES = ["tundra", "plains", "grassland", "desert", "tropical"]
U32 = 0xFFFFFFFF


def mulberry32(seed):
    state = {"a": seed & U32}

    def imul(a, b):
        r = (a * b) & U32
        return r - 0x100000000 if r >= 0x80000000 else r

    def rand():
        state["a"] = (state["a"] + 0x6D2B79F5) & U32
        a = state["a"]
        t = (a ^ (a >> 15)) & U32
        t = imul(t, 1 | a) & U32
        inner = imul((t ^ (t >> 7)) & U32, 61 | t) & U32
        t = (((t + inner) & U32) ^ t) & U32
        return ((t ^ (t >> 14)) & U32) / 4294967296.0

    return rand


class ValueNoise:
    """Coarse lattice of random values, bilinearly interpolated. Deterministic."""

    def __init__(self, seed, gw, gh):
        rand = mulberry32(seed)
        self.gw, self.gh = gw, gh
        self.g = [[rand() for _ in range(gw + 1)] for _ in range(gh + 1)]

    def at(self, u, v):
        u = min(max(u, 0.0), 0.9999)
        v = min(max(v, 0.0), 0.9999)
        fx, fy = u * self.gw, v * self.gh
        x0, y0 = int(fx), int(fy)
        tx, ty = fx - x0, fy - y0
        sx = tx * tx * (3 - 2 * tx)
        sy = ty * ty * (3 - 2 * ty)
        a = self.g[y0][x0] * (1 - sx) + self.g[y0][x0 + 1] * sx
        b = self.g[y0 + 1][x0] * (1 - sx) + self.g[y0 + 1][x0 + 1] * sx
        return a * (1 - sy) + b * sy


def octave(noise_list, u, v):
    total, amp, norm = 0.0, 1.0, 0.0
    for n in noise_list:
        total += n.at(u, v) * amp
        norm += amp
        amp *= 0.5
    return total / norm


# ------------------------------------------------------------ master disc
def build_master():
    """Returns a dict of master-grid cells keyed (mx,my) -> piece/terrain/biome."""
    rx = ry = CFG["discRadius"]
    core_f = CFG["coreFraction"]

    elev = [ValueNoise(0xE1E0 + i, 5 + i * 3, 4 + i * 2) for i in range(3)]
    temp = [ValueNoise(0x7E30 + i, 4 + i * 3, 3 + i * 2) for i in range(3)]
    moist = [ValueNoise(0x30157 + i, 4 + i * 3, 3 + i * 2) for i in range(3)]
    rim = ValueNoise(0xC0A57, 5, 2)
    frac = ValueNoise(0xF4AC7, 3, 6)

    cells = {}
    w, h = rx * 2 + 1, ry * 2 + 1
    for my in range(h):
        for mx in range(w):
            dx = (mx - rx) / rx
            dy = (my - ry) / ry
            r = math.hypot(dx, dy)
            if r == 0:
                r = 1e-6
            theta = math.atan2(dy, dx)          # -pi .. pi
            tnorm = (theta + math.pi) / (2 * math.pi)   # 0..1

            # jagged fracture lines: perturb the angle by a radius-dependent
            # amount before deciding which sixth we're in
            # Shift by half a sector: wedge bisectors then sit at 0/60/120/180/
            # 240/300 degrees rather than straddling the vertical. That keeps the
            # tallest wedge 13% shorter, which is what lets the disc be bigger.
            t_rot = (tnorm + 1.0 / 12.0) % 1.0
            sector_v = (t_rot * 6) % 1.0
            wobble = (frac.at(r, sector_v) - 0.5) * 2 * CFG["fractureJitter"]
            t_shift = (t_rot + wobble / 6.0) % 1.0
            wedge = int(t_shift * 6) % 6
            local_v = (t_shift * 6) % 1.0        # position within the 60deg sector

            # outer coastline wobble - sampled in WEDGE-LOCAL angle so that all
            # six rims are the same shape
            if r > 1.0 + (rim.at(local_v, 0.5) - 0.5) * 2 * CFG["rimNoise"]:
                continue

            if r < core_f:
                piece = "core"
                u = r / core_f
            else:
                piece = wedge
                u = (r - core_f) / (1.0 - core_f)

            e = octave(elev, u, local_v)
            # push elevation up toward the fracture edges: rift mountains
            edge = 1.0 - abs(local_v - 0.5) * 2
            e = e * 0.82 + (1.0 - edge) * 0.20

            if e > CFG["mountainThreshold"]:
                terr = MOUNTAIN
            elif e > CFG["hillThreshold"]:
                terr = HILL
            else:
                terr = FLAT

            t = octave(temp, u, local_v)
            m = octave(moist, u, local_v)
            if t < 0.34:
                biome = TUNDRA
            elif t > 0.66:
                biome = TROPICAL if m > 0.45 else DESERT
            else:
                biome = GRASSLAND if m > 0.50 else PLAINS

            cells[(mx, my)] = dict(piece=piece, terrain=terr, biome=biome,
                                   elev=e, r=r)

    drown_fragments(cells)
    equalise_wedges(cells)
    return cells


def drown_fragments(cells):
    """The fracture jitter can shear off little scraps. Remove any piece
    fragment not connected to the bulk of its own piece."""
    by_piece = {}
    for k, c in cells.items():
        by_piece.setdefault(c["piece"], []).append(k)

    for pid, keys in by_piece.items():
        keyset = set(keys)
        seen, blobs = set(), []
        for start in keys:
            if start in seen:
                continue
            stack, blob = [start], []
            seen.add(start)
            while stack:
                x_, y_ = stack.pop()
                blob.append((x_, y_))
                for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    n = (x_+dx, y_+dy)
                    if n in keyset and n not in seen:
                        seen.add(n); stack.append(n)
            blobs.append(blob)
        blobs.sort(key=len, reverse=True)
        for blob in blobs[1:]:
            if len(blob) < CFG["minFragment"] or True:
                for k in blob:
                    del cells[k]


def equalise_wedges(cells):
    """A hex grid can't be rotated by 60 degrees onto itself, so discretisation
    leaves the wedges a few tiles apart even on a perfect circle. Trim the
    outermost tiles of the larger wedges until every wedge matches the
    smallest. Rim tiles are the least disruptive thing to remove."""
    wedges = {}
    for k, c in cells.items():
        if c["piece"] != "core":
            wedges.setdefault(c["piece"], []).append(k)
    if not wedges:
        return
    target = min(len(v) for v in wedges.values())
    for pid, keys in wedges.items():
        excess = len(keys) - target
        if excess <= 0:
            continue
        keys.sort(key=lambda k: cells[k]["r"], reverse=True)
        for k in keys[:excess]:
            del cells[k]


# ------------------------------------------------------------------ drift
def piece_offsets():
    """Translation applied to each piece when the continent breaks up."""
    D = CFG["driftDistance"]
    offs = {"core": (0, 0)}
    for k in range(6):
        # bisector of wedge k, matching the wedge indexing in build_master
        phi = -math.pi + k * (math.pi / 3)
        offs[k] = (round(D * math.cos(phi)), round(D * math.sin(phi)))
    return offs


def assemble(width=106, height=66, drifted=True):
    master = build_master()
    offs = piece_offsets() if drifted else {k: (0, 0) for k in list(range(6)) + ["core"]}
    rx = ry = CFG["discRadius"]
    cx, cy = width // 2, height // 2

    terrain = np.zeros((height, width), dtype=int)
    biome = np.full((height, width), -1, dtype=int)
    piece = np.full((height, width), -2, dtype=int)   # -2 water, -1 core, 0..5 wedge

    counts = {}
    for (mx, my), c in master.items():
        ox, oy = offs[c["piece"]]
        x = cx - rx + mx + ox
        y = cy - ry + my + oy
        if not (0 <= x < width):
            continue
        if y < CFG["polarRows"] or y >= height - CFG["polarRows"]:
            continue
        terrain[y, x] = c["terrain"]
        biome[y, x] = c["biome"]
        piece[y, x] = -1 if c["piece"] == "core" else c["piece"]
        counts[c["piece"]] = counts.get(c["piece"], 0) + 1
    return terrain, biome, piece, counts, offs


# ------------------------------------------------------------------ render
BIOME_COLORS = {
    TUNDRA:    "#9db3a8",
    PLAINS:    "#b7a55e",
    GRASSLAND: "#5d8c4a",
    DESERT:    "#cbb27a",
    TROPICAL:  "#2f7038",
}
HILL_MIX, MTN_COLOR = 0.72, "#8a8a86"
DEEP, SHALLOW = "#123a5c", "#1d5f8a"


def mix(hexc, f):
    h = hexc.lstrip("#")
    r, g, b = (int(h[i:i+2], 16) for i in (0, 2, 4))
    return "#%02x%02x%02x" % (int(r*f), int(g*f), int(b*f))


def is_coast(terrain, x, y, W, H):
    for dx, dy in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1),(1,-1),(-1,1)):
        nx, ny = x+dx, y+dy
        if 0 <= nx < W and 0 <= ny < H and terrain[ny, nx] != WATER:
            return True
    return False


def render(terrain, biome, piece, W, H, path, title, show_labels=True):
    fig, ax = plt.subplots(figsize=(19, 12))
    fig.patch.set_facecolor("#0b1c2c")
    ax.set_facecolor(DEEP)

    patches, colors = [], []
    for y in range(H):
        for x in range(W):
            px = x + (0.5 if y % 2 else 0.0)
            py = y * 0.866
            t = terrain[y, x]
            if t == WATER:
                c = SHALLOW if is_coast(terrain, x, y, W, H) else DEEP
            elif t == MOUNTAIN:
                c = MTN_COLOR
            else:
                base = BIOME_COLORS[biome[y, x]]
                c = mix(base, HILL_MIX) if t == HILL else base
            patches.append(RegularPolygon((px, py), numVertices=6, radius=0.58, orientation=0))
            colors.append(c)
    ax.add_collection(PatchCollection(patches, facecolors=colors, edgecolors="none"))

    if show_labels:
        for pid in list(range(6)) + [-1]:
            ys, xs = np.where(piece == pid)
            if len(xs) == 0:
                continue
            mx_, my_ = xs.mean(), ys.mean()
            label = "CENTRE\n(Distant Lands\nfor everyone)" if pid == -1 else f"PETAL {pid+1}"
            ax.text(mx_, my_*0.866, label, color="white", ha="center", va="center",
                    fontsize=10, fontweight="bold", zorder=6,
                    bbox=dict(boxstyle="round,pad=0.35", fc="#000000", alpha=0.6, ec="none"))

    ax.set_xlim(-1, W+1); ax.set_ylim(-1, H*0.866+2)
    ax.set_aspect("equal"); ax.axis("off")
    ax.set_title(title, color="white", fontsize=15, pad=14)

    legend = [Line2D([0],[0], marker="h", color="none", markerfacecolor=BIOME_COLORS[b],
                     markersize=15, label=BIOME_NAMES[b].title()) for b in
              (TUNDRA, PLAINS, GRASSLAND, DESERT, TROPICAL)]
    legend.append(Line2D([0],[0], marker="h", color="none", markerfacecolor=MTN_COLOR,
                         markersize=15, label="Mountain"))
    leg = ax.legend(handles=legend, loc="lower center", ncol=6, frameon=True,
                    facecolor="#0b1c2c", edgecolor="#33506b", fontsize=10,
                    bbox_to_anchor=(0.5, -0.06))
    for t in leg.get_texts():
        t.set_color("white")

    plt.tight_layout()
    plt.savefig(path, dpi=105, facecolor=fig.get_facecolor(), bbox_inches="tight")
    print("saved", path)


# ------------------------------------------------------------------ audit
def audit(terrain, biome, piece, counts, W, H):
    print("\n--- PIECE SIZES ---")
    for k in list(range(6)) + ["core"]:
        n = int((piece == (-1 if k == "core" else k)).sum())
        print(f"  {str(k):5s}  {n:4d} land tiles")

    print("\n--- BIOME MIX PER PETAL (must be identical across all six) ---")
    print(f"  {'petal':6s} " + " ".join(f"{n[:5]:>6s}" for n in BIOME_NAMES) + "   mtn   hill")
    rows = []
    for k in range(6):
        mask = piece == k
        row = [int(((biome == b) & mask).sum()) for b in range(5)]
        mtn = int(((terrain == MOUNTAIN) & mask).sum())
        hil = int(((terrain == HILL) & mask).sum())
        rows.append(row + [mtn, hil])
        print(f"  {k+1:<6d} " + " ".join(f"{v:6d}" for v in row) + f"  {mtn:5d} {hil:6d}")
    spread = [max(r[i] for r in rows) - min(r[i] for r in rows) for i in range(7)]
    print(f"  {'spread':6s} " + " ".join(f"{v:6d}" for v in spread[:5]) +
          f"  {spread[5]:5d} {spread[6]:6d}")
    print(f"  -> every petal contains all 5 biomes: "
          f"{all(all(r[i] > 0 for i in range(5)) for r in rows)}")

    print("\n--- LANDMASS CONNECTIVITY ---")
    seen = np.zeros_like(terrain, dtype=bool)
    blobs = []
    for sy in range(H):
        for sx in range(W):
            if terrain[sy, sx] == WATER or seen[sy, sx]:
                continue
            stack, n = [(sx, sy)], 0
            seen[sy, sx] = True
            while stack:
                x_, y_ = stack.pop(); n += 1
                odd = y_ % 2
                for dx, dy in ((1,0),(-1,0),(0,1),(0,-1),
                               (1 if odd else -1,1),(1 if odd else -1,-1)):
                    nx, ny = x_+dx, y_+dy
                    if 0 <= nx < W and 0 <= ny < H and not seen[ny,nx] and terrain[ny,nx] != WATER:
                        seen[ny,nx] = True; stack.append((nx,ny))
            blobs.append(n)
    print(f"  {len(blobs)} separate landmasses (want exactly 7)")
    print("  sizes: " + ", ".join(str(b) for b in sorted(blobs, reverse=True)))

    print("\n--- CENTRE CLEARANCE (needs >= 8 water tiles to every petal) ---")
    core = [(x, y) for y in range(H) for x in range(W) if piece[y, x] == -1]
    worst = 999
    for k in range(6):
        pet = [(x, y) for y in range(H) for x in range(W) if piece[y, x] == k]
        d = min(math.hypot(a[0]-b[0], (a[1]-b[1])*0.866) for a in core for b in pet)
        worst = min(worst, d)
        print(f"  petal {k+1}: {d:.1f} tiles")
    print(f"  worst: {worst:.1f}  {'OK' if worst >= 8 else 'TOO CLOSE'}")

    land = int((terrain != WATER).sum())
    print(f"\n  total land {land} / {W*H} = {100*land/(W*H):.1f}%")


if __name__ == "__main__":
    W, H = 106, 66
    t0, b0, p0, c0, _ = assemble(W, H, drifted=False)
    render(t0, b0, p0, W, H, "/mnt/user-data/outputs/clover-pangaea.png",
           "Before the break-up: one continent, generated with 6-fold rotational symmetry",
           show_labels=False)

    t, b, p, c, offs = assemble(W, H, drifted=True)
    render(t, b, p, W, H, "/mnt/user-data/outputs/clover-preview.png",
           "Six-Leaf Clover v2  -  the same continent, drifted apart  (106 x 66, Huge)")
    audit(t, b, p, c, W, H)
