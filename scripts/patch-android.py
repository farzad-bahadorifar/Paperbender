#!/usr/bin/env python3
"""
Post-sync Capacitor Android patcher for Paperbender:
1. Sets sensorLandscape orientation in AndroidManifest.xml.
2. Ensures English app name "Paperbender" in strings.xml.
3. Configures true immersive edge-to-edge fullscreen (hiding status & navigation bars,
   extending into display cutout / notch) in styles.xml & MainActivity.java.
4. Generates crisp supersampled Origami Paper-Jet launcher icons across all mipmap
   densities and adaptive icon XMLs (replacing Capacitor's default logo).
"""

import math
import os
import re
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ANDROID_RES = ROOT / "android" / "app" / "src" / "main" / "res"
MANIFEST_PATH = ROOT / "android" / "app" / "src" / "main" / "AndroidManifest.xml"
STRINGS_PATH = ANDROID_RES / "values" / "strings.xml"
STYLES_PATH = ANDROID_RES / "values" / "styles.xml"
MAIN_ACTIVITY_PATH = (
    ROOT / "android" / "app" / "src" / "main" / "java" / "ir" / "paperbender" / "kaghazafzar" / "MainActivity.java"
)


def encode_png_rgba(width: int, height: int, rgba: bytearray) -> bytes:
    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    raw_rows = bytearray()
    stride = width * 4
    for y in range(height):
        raw_rows.append(0)  # filter type 0
        start = y * stride
        raw_rows.extend(rgba[start : start + stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw_rows), 9)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")


def point_in_tri(px: float, py: float, a, b, c) -> bool:
    ax, ay = a
    bx, by = b
    cx, cy = c
    v0x, v0y = cx - ax, cy - ay
    v1x, v1y = bx - ax, by - ay
    v2x, v2y = px - ax, py - ay
    dot00 = v0x * v0x + v0y * v0y
    dot01 = v0x * v1x + v0y * v1y
    dot02 = v0x * v2x + v0y * v2y
    dot11 = v1x * v1x + v1y * v1y
    dot12 = v1x * v2x + v1y * v2y
    denom = dot00 * dot11 - dot01 * dot01
    if abs(denom) < 1e-9:
        return False
    inv = 1.0 / denom
    u = (dot11 * dot02 - dot01 * dot12) * inv
    v = (dot00 * dot12 - dot01 * dot02) * inv
    return u >= 0.0 and v >= 0.0 and (u + v) <= 1.0


def dist_to_segment(px: float, py: float, a, b) -> float:
    ax, ay = a
    bx, by = b
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    seg_len2 = vx * vx + vy * vy
    if seg_len2 <= 1e-9:
        return math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, (wx * vx + wy * vy) / seg_len2))
    proj_x = ax + t * vx
    proj_y = ay + t * vy
    return math.hypot(px - proj_x, py - proj_y)


def blend(dst, src_r, src_g, src_b, src_a):
    # dst is (r, g, b, a) in 0..1
    dr, dg, db, da = dst
    out_a = src_a + da * (1.0 - src_a)
    if out_a <= 1e-6:
        return (0.0, 0.0, 0.0, 0.0)
    out_r = (src_r * src_a + dr * da * (1.0 - src_a)) / out_a
    out_g = (src_g * src_a + dg * da * (1.0 - src_a)) / out_a
    out_b = (src_b * src_a + db * da * (1.0 - src_a)) / out_a
    return (out_r, out_g, out_b, out_a)


def render_origami_icon(size: int, round_mask: bool = False, transparent_bg: bool = False) -> bytes:
    """
    Renders a crisp 3x3 supersampled Origami Paper Jet icon in normalized [0..1] coords.
    For adaptive foregrounds (transparent_bg=True), places the jet cleanly inside the 66% safe zone.
    """
    ss = 3
    rgba = bytearray(size * size * 4)

    # Jet geometry in normalized [0..1] space (tilted slightly upward-right -18 deg for dynamism)
    angle = -0.30
    ca, sa = math.cos(angle), math.sin(angle)
    scale = 0.54 if transparent_bg else 0.72

    def xform(ux: float, uy: float):
        rx = (ux * ca - uy * sa) * scale + 0.50
        ry = (ux * sa + uy * ca) * scale + 0.50
        return (rx, ry)

    nose = xform(0.46, 0.0)
    top_wing = xform(-0.42, -0.38)
    bot_wing = xform(-0.42, 0.38)
    tail = xform(-0.22, 0.0)
    shadow_off = (0.015, 0.055)
    s_nose = (nose[0] + shadow_off[0], nose[1] + shadow_off[1])
    s_top = (top_wing[0] + shadow_off[0], top_wing[1] + shadow_off[1])
    s_bot = (bot_wing[0] + shadow_off[0], bot_wing[1] + shadow_off[1])
    s_tail = (tail[0] + shadow_off[0], tail[1] + shadow_off[1])

    ink_stroke = 0.022 if transparent_bg else 0.028
    crease_stroke = 0.016 if transparent_bg else 0.020

    bg_r, bg_g, bg_b = 246 / 255, 241 / 255, 229 / 255
    grid_r, grid_g, grid_b = 226 / 255, 217 / 255, 195 / 255
    top_r, top_g, top_b = 59 / 255, 130 / 255, 246 / 255
    bot_r, bot_g, bot_b = 30 / 255, 58 / 255, 138 / 255
    ink_r, ink_g, ink_b = 41 / 255, 37 / 255, 36 / 255
    crs_r, crs_g, crs_b = 147 / 255, 197 / 255, 253 / 255

    edges = [
        (nose, top_wing),
        (top_wing, tail),
        (tail, bot_wing),
        (bot_wing, nose),
    ]

    for y in range(size):
        for x in range(size):
            acc_r = acc_g = acc_b = acc_a = 0.0
            for sy in range(ss):
                for sx in range(ss):
                    u = (x + (sx + 0.5) / ss) / size
                    v = (y + (sy + 0.5) / ss) / size

                    if round_mask and ((u - 0.5) ** 2 + (v - 0.5) ** 2 > 0.49 ** 2):
                        continue

                    if transparent_bg:
                        col = (0.0, 0.0, 0.0, 0.0)
                    else:
                        # Drafting paper + architectural grid lines
                        on_grid = ((u * 4) % 1.0 < 0.06) or ((v * 4) % 1.0 < 0.06)
                        if on_grid:
                            col = (grid_r, grid_g, grid_b, 1.0)
                        else:
                            col = (bg_r, bg_g, bg_b, 1.0)
                        # Subtle corner/edge ink frame for legacy square icon
                        if not round_mask and (u < 0.04 or u > 0.96 or v < 0.04 or v > 0.96):
                            col = (ink_r, ink_g, ink_b, 1.0)

                    # Soft drop shadow
                    if point_in_tri(u, v, s_nose, s_top, s_tail) or point_in_tri(u, v, s_nose, s_bot, s_tail):
                        col = blend(col, ink_r, ink_g, ink_b, 0.22)

                    # Origami Paper Jet Wings
                    if point_in_tri(u, v, nose, top_wing, tail):
                        col = blend(col, top_r, top_g, top_b, 1.0)
                    if point_in_tri(u, v, nose, bot_wing, tail):
                        col = blend(col, bot_r, bot_g, bot_b, 1.0)

                    # Center spine fold crease
                    if dist_to_segment(u, v, nose, tail) <= crease_stroke:
                        col = blend(col, crs_r, crs_g, crs_b, 1.0)

                    # Crisp ink outline
                    for ea, eb in edges:
                        if dist_to_segment(u, v, ea, eb) <= ink_stroke:
                            col = blend(col, ink_r, ink_g, ink_b, 1.0)
                            break

                    acc_r += col[0] * col[3]
                    acc_g += col[1] * col[3]
                    acc_b += col[2] * col[3]
                    acc_a += col[3]

            samples = ss * ss
            idx = (y * size + x) * 4
            if acc_a > 1e-6:
                rgba[idx] = min(255, int(round((acc_r / acc_a) * 255)))
                rgba[idx + 1] = min(255, int(round((acc_g / acc_a) * 255)))
                rgba[idx + 2] = min(255, int(round((acc_b / acc_a) * 255)))
                rgba[idx + 3] = min(255, int(round((acc_a / samples) * 255)))

    return encode_png_rgba(size, size, rgba)


def patch_manifest():
    if not MANIFEST_PATH.exists():
        print("AndroidManifest.xml not found, skipping.")
        return
    txt = MANIFEST_PATH.read_text(encoding="utf-8")
    if 'android:screenOrientation=' not in txt:
        txt = txt.replace("<activity", '<activity android:screenOrientation="sensorLandscape"', 1)
    else:
        txt = re.sub(
            r'android:screenOrientation="[^"]*"',
            'android:screenOrientation="sensorLandscape"',
            txt,
            count=1,
        )
    MANIFEST_PATH.write_text(txt, encoding="utf-8")
    print("Patched AndroidManifest.xml -> sensorLandscape")


def patch_strings():
    if not STRINGS_PATH.exists():
        return
    txt = STRINGS_PATH.read_text(encoding="utf-8")
    txt = re.sub(r'(<string name="app_name">)[^<]*(</string>)', r"\1Paperbender\2", txt)
    txt = re.sub(r'(<string name="title_activity_main">)[^<]*(</string>)', r"\1Paperbender\2", txt)
    STRINGS_PATH.write_text(txt, encoding="utf-8")
    print("Patched strings.xml -> Paperbender")


def patch_styles():
    if not STYLES_PATH.exists():
        return
    txt = STYLES_PATH.read_text(encoding="utf-8")
    fullscreen_items = """        <item name="android:windowFullscreen">true</item>
        <item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>
        <item name="android:windowTranslucentStatus">false</item>
        <item name="android:windowTranslucentNavigation">false</item>"""

    if "windowLayoutInDisplayCutoutMode" not in txt:
        txt = txt.replace(
            '<item name="windowNoTitle">true</item>',
            '<item name="windowNoTitle">true</item>\n' + fullscreen_items,
        )
    STYLES_PATH.write_text(txt, encoding="utf-8")
    print("Patched styles.xml -> fullscreen + shortEdges cutout")


def patch_main_activity():
    if not MAIN_ACTIVITY_PATH.exists():
        print(f"MainActivity.java not found at {MAIN_ACTIVITY_PATH}")
        return
    java_code = """package ir.paperbender.kaghazafzar;

import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        applyImmersiveFullscreen();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveFullscreen();
        }
    }

    private void applyImmersiveFullscreen() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.hide(WindowInsetsCompat.Type.systemBars());
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
        }
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
        );
    }
}
"""
    MAIN_ACTIVITY_PATH.write_text(java_code, encoding="utf-8")
    print("Patched MainActivity.java -> immersive sticky fullscreen")


def generate_icons():
    if not ANDROID_RES.exists():
        print("Android res folder not found, skipping icon generation.")
        return

    densities = {
        "mdpi": (48, 108),
        "hdpi": (72, 162),
        "xhdpi": (96, 216),
        "xxhdpi": (144, 324),
        "xxxhdpi": (192, 432),
    }

    for density, (legacy_sz, fg_sz) in densities.items():
        d_dir = ANDROID_RES / f"mipmap-{density}"
        d_dir.mkdir(parents=True, exist_ok=True)
        (d_dir / "ic_launcher.png").write_bytes(render_origami_icon(legacy_sz, round_mask=False, transparent_bg=False))
        (d_dir / "ic_launcher_round.png").write_bytes(render_origami_icon(legacy_sz, round_mask=True, transparent_bg=False))
        (d_dir / "ic_launcher_foreground.png").write_bytes(render_origami_icon(fg_sz, round_mask=False, transparent_bg=True))

    drawable_dir = ANDROID_RES / "drawable"
    drawable_dir.mkdir(parents=True, exist_ok=True)
    (drawable_dir / "ic_launcher_background.xml").write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<vector xmlns:android="http://schemas.android.com/apk/res/android"\n'
        '    android:width="108dp"\n'
        '    android:height="108dp"\n'
        '    android:viewportWidth="108"\n'
        '    android:viewportHeight="108">\n'
        '    <path android:fillColor="#F6F1E5" android:pathData="M0,0h108v108h-108z"/>\n'
        '    <path android:strokeColor="#E2D9C3" android:strokeWidth="1.2"\n'
        '        android:pathData="M27,0V108 M54,0V108 M81,0V108 M0,27H108 M0,54H108 M0,81H108"/>\n'
        '</vector>\n',
        encoding="utf-8",
    )

    anydpi_dir = ANDROID_RES / "mipmap-anydpi-v26"
    anydpi_dir.mkdir(parents=True, exist_ok=True)
    adaptive_xml = (
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
        '    <background android:drawable="@drawable/ic_launcher_background"/>\n'
        '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
        '</adaptive-icon>\n'
    )
    (anydpi_dir / "ic_launcher.xml").write_text(adaptive_xml, encoding="utf-8")
    (anydpi_dir / "ic_launcher_round.xml").write_text(adaptive_xml, encoding="utf-8")
    print("Generated Paperbender Origami launcher icons across all Android densities.")


if __name__ == "__main__":
    patch_manifest()
    patch_strings()
    patch_styles()
    patch_main_activity()
    generate_icons()
