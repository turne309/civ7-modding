"""
Better Clover - "Seven Isles"

One large circular island sits at the centre of the world. Six more islands,
all stamped from the exact same tile template (never rotated or resampled,
only translated), sit in a ring around it 60 degrees apart. Every island -
the centre and all six ring islands - is separated from every other island
by open ocean.

This is a preview/audit renderer. It ports the geometry from
better-clover-map.ts exactly, so it can verify isolation and congruency
before the script is ever loaded by the game.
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
    islandRadius=12,
    centerRadius=18,
    minGap=6,
    rimNoise=0.14,
    polarRows=2,
    seamOceanCols=5,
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


def octaves(base_seed):
    layers = [ValueNoise(base_seed + i, 4 + i * 3, 3 + i * 2) for i in range(3)]

    def sample(u, v):
        total, amp, norm = 0.0, 1.0, 0.0
        for n in layers:
            total += n.at(u, v) * amp
            norm += amp
            amp *= 0.5
        return total / norm

    return sample


# ------------------------------------------------------------ island template
def build_island_template(seed_base, radius, rim_noise_amt):
    """One circular disc of the given radius, wobbled at the rim. Returns a
    dict (dx,dy) -> (terrain, biome), same shape as better-clover-map.ts's
    buildIslandTemplate()."""
    elev = octaves(seed_base + 0x10)
    temp = octaves(seed_base + 0x20)
    moist = octaves(seed_base + 0x30)
    rim = ValueNoise(seed_base + 0x40, 6, 2)

    R = math.ceil(radius * (1 + rim_noise_amt))
    size = R * 2 + 1
    cells = {}
    for my in range(size):
        for mx in range(size):
            dx, dy = mx - R, my - R
            r = math.hypot(dx, dy) / radius
            if r == 0:
                r = 1e-6
            angle = (math.atan2(dy, dx) + math.pi) / (2 * math.pi)

            if r > 1.0 + (rim.at(angle, 0.5) - 0.5) * 2 * rim_noise_amt:
                continue

            e = elev(r, angle)
            if e > CFG["mountainThreshold"]:
                terr = MOUNTAIN
            elif e > CFG["hillThreshold"]:
                terr = HILL
            else:
                terr = FLAT

            t = temp(r, angle)
            m = moist(r, angle)
            if t < 0.34:
                biome = TUNDRA
            elif t > 0.66:
                biome = TROPICAL if m > 0.45 else DESERT
            else:
                biome = GRASSLAND if m > 0.50 else PLAINS

            cells[(dx, dy)] = (terr, biome)

    keep_largest_blob(cells)
    return cells


def keep_largest_blob(cells):
    keyset = set(cells.keys())
    seen, blobs = set(), []
    for start in keyset:
        if start in seen:
            continue
        stack, blob = [start], []
        seen.add(start)
        while stack:
            x_, y_ = stack.pop()
            blob.append((x_, y_))
            for ddx, ddy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (x_ + ddx, y_ + ddy)
                if n in keyset and n not in seen:
                    seen.add(n)
                    stack.append(n)
        blobs.append(blob)
    blobs.sort(key=len, reverse=True)
    for blob in blobs[1:]:
        for k in blob:
            del cells[k]


# ------------------------------------------------------------------ geometry
def fit_geometry(width, height):
    extent_factor = 1 + CFG["rimNoise"]
    a0, c0 = CFG["islandRadius"], CFG["centerRadius"]
    ring_vs_ring = 2 * extent_factor * a0 + CFG["minGap"]
    center_vs_ring = extent_factor * (a0 + c0) + CFG["minGap"]
    d0 = max(ring_vs_ring, center_vs_ring) * 1.05

    half_h = height // 2 - CFG["polarRows"]
    half_w = width // 2 - CFG["seamOceanCols"]

    needed_half_h = extent_factor * a0 + 0.866 * d0
    needed_half_w = extent_factor * a0 + d0

    scale = min(1.0, half_h / needed_half_h, half_w / needed_half_w)
    return dict(
        islandRadius=a0 * scale,
        centerRadius=c0 * scale,
        ringDistance=d0 * scale,
        scale=scale,
    )


def ring_offsets(distance):
    offs = []
    for k in range(6):
        phi = -math.pi + k * (math.pi / 3)
        offs.append((round(distance * math.cos(phi)), round(distance * math.sin(phi))))
    return offs


def assemble(width=106, height=66):
    geo = fit_geometry(width, height)
    cx, cy = width // 2, height // 2

    center_template = build_island_template(0xC0FFEE, geo["centerRadius"], CFG["rimNoise"])
    ring_template = build_island_template(0xBEEF, geo["islandRadius"], CFG["rimNoise"])

    terrain = np.zeros((height, width), dtype=int)
    biome = np.full((height, width), -1, dtype=int)
    piece = np.full((height, width), -2, dtype=int)  # -2 water, -1 centre, 0..5 ring

    def stamp(template, ox, oy, pid):
        n = 0
        for (dx, dy), (terr, bio) in template.items():
            x, y = ox + dx, oy + dy
            if not (0 <= x < width):
                continue
            if y < CFG["polarRows"] or y >= height - CFG["polarRows"]:
                continue
            terrain[y, x] = terr
            biome[y, x] = bio
            piece[y, x] = pid
            n += 1
        return n

    counts = {"core": stamp(center_template, cx, cy, -1)}
    offs = ring_offsets(geo["ringDistance"])
    for k in range(6):
        ox, oy = cx + offs[k][0], cy + offs[k][1]
        counts[k] = stamp(ring_template, ox, oy, k)

    return terrain, biome, piece, counts, geo


# ------------------------------------------------------------------ render
BIOME_COLORS = {
    TUNDRA: "#9db3a8",
    PLAINS: "#b7a55e",
    GRASSLAND: "#5d8c4a",
    DESERT: "#cbb27a",
    TROPICAL: "#2f7038",
}
HILL_MIX, MTN_COLOR = 0.72, "#8a8a86"
DEEP, SHALLOW = "#123a5c", "#1d5f8a"


def mix(hexc, f):
    h = hexc.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    return "#%02x%02x%02x" % (int(r * f), int(g * f), int(b * f))


def is_coast(terrain, x, y, W, H):
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
        nx, ny = x + dx, y + dy
        if 0 <= nx < W and 0 <= ny < H and terrain[ny, nx] != WATER:
            return True
    return False


def render(terrain, biome, piece, W, H, path, title):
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

    for pid in list(range(6)) + [-1]:
        ys, xs = np.where(piece == pid)
        if len(xs) == 0:
            continue
        mx_, my_ = xs.mean(), ys.mean()
        label = "CENTRE" if pid == -1 else f"ISLE {pid + 1}"
        ax.text(mx_, my_ * 0.866, label, color="white", ha="center", va="center",
                fontsize=10, fontweight="bold", zorder=6,
                bbox=dict(boxstyle="round,pad=0.35", fc="#000000", alpha=0.6, ec="none"))

    ax.set_xlim(-1, W + 1)
    ax.set_ylim(-1, H * 0.866 + 2)
    ax.set_aspect("equal")
    ax.axis("off")
    ax.set_title(title, color="white", fontsize=15, pad=14)

    legend = [Line2D([0], [0], marker="h", color="none", markerfacecolor=BIOME_COLORS[b],
                      markersize=15, label=BIOME_NAMES[b].title()) for b in
              (TUNDRA, PLAINS, GRASSLAND, DESERT, TROPICAL)]
    legend.append(Line2D([0], [0], marker="h", color="none", markerfacecolor=MTN_COLOR,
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
def audit(terrain, biome, piece, counts, geo, W, H):
    print(f"\n--- FITTED GEOMETRY (scale {geo['scale']:.3f}) ---")
    print(f"  islandRadius {geo['islandRadius']:.1f}  centerRadius {geo['centerRadius']:.1f}  "
          f"ringDistance {geo['ringDistance']:.1f}")

    print("\n--- PIECE SIZES (the six ring islands must be IDENTICAL) ---")
    for k in list(range(6)) + ["core"]:
        print(f"  {str(k):5s}  {counts[k]:4d} land tiles")
    ring_sizes = [counts[k] for k in range(6)]
    print(f"  -> all six ring islands identical: {len(set(ring_sizes)) == 1}")

    print("\n--- CONGRUENCY: are the six ring islands bit-for-bit identical? ---")
    ring_masks = []
    for k in range(6):
        ys, xs = np.where(piece == k)
        cy, cx = ys.mean(), xs.mean()
        ring_masks.append(set(zip((ys - round(cy)).tolist(), (xs - round(cx)).tolist())))
    identical = all(m == ring_masks[0] for m in ring_masks[1:])
    print(f"  -> {'IDENTICAL SHAPE' if identical else 'MISMATCH (rounding/clipping at grid edge)'}")

    print("\n--- LANDMASS CONNECTIVITY (want exactly 7: 1 centre + 6 isles) ---")
    seen = np.zeros_like(terrain, dtype=bool)
    blobs = []
    for sy in range(H):
        for sx in range(W):
            if terrain[sy, sx] == WATER or seen[sy, sx]:
                continue
            stack, n = [(sx, sy)], 0
            seen[sy, sx] = True
            while stack:
                x_, y_ = stack.pop()
                n += 1
                odd = y_ % 2
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1),
                               (1 if odd else -1, 1), (1 if odd else -1, -1)):
                    nx, ny = x_ + dx, y_ + dy
                    if 0 <= nx < W and 0 <= ny < H and not seen[ny, nx] and terrain[ny, nx] != WATER:
                        seen[ny, nx] = True
                        stack.append((nx, ny))
            blobs.append(n)
    print(f"  {len(blobs)} separate landmasses")
    print("  sizes: " + ", ".join(str(b) for b in sorted(blobs, reverse=True)))

    print("\n--- ISOLATION (minimum ocean gap between every pair of islands) ---")
    groups = {k: [(x, y) for y in range(H) for x in range(W) if piece[y, x] == k] for k in list(range(6)) + [-1]}
    ids = list(range(6)) + [-1]
    worst = 999
    for i in range(len(ids)):
        for j in range(i + 1, len(ids)):
            a, b = groups[ids[i]], groups[ids[j]]
            if not a or not b:
                continue
            d = min(math.hypot(p[0] - q[0], (p[1] - q[1]) * 0.866) for p in a for q in b)
            worst = min(worst, d)
    print(f"  worst-case clearance: {worst:.1f} tiles  {'OK' if worst >= CFG['minGap'] else 'TOO CLOSE'}")

    land = int((terrain != WATER).sum())
    print(f"\n  total land {land} / {W * H} = {100 * land / (W * H):.1f}%")


if __name__ == "__main__":
    W, H = 106, 66
    t, b, p, c, geo = assemble(W, H)
    render(t, b, p, W, H, "/mnt/user-data/outputs/better-clover-preview.png",
           "Better Clover  -  one centre island, six identical isolated islands ringing it  (106 x 66, Huge)")
    audit(t, b, p, c, geo, W, H)
