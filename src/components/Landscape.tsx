// Original vector landscape. All geometry is local, including the halftone sky.
export function Landscape() {
  const ridges = [
    "M0 190L50 174 96 185 183 136 215 143 254 111 279 118 300 98 330 116 403 91 475 136 543 106 596 132 672 81 709 92 770 53",
    "M0 231L92 194 135 202 168 176 191 171 250 134 283 156 346 110 383 145 444 146 506 121 563 154 612 132 650 137 716 90 770 117",
    "M0 244L111 217 190 196 220 177 261 186 309 155 351 165 399 127 457 160 567 162 636 151 690 123 726 130 770 99",
  ];
  return (
    <svg
      className="scene"
      viewBox="0 0 770 260"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden
    >
      <defs>
        <radialGradient id="dawn">
          <stop stopColor="#ec6630" />
          <stop offset=".38" stopColor="#8c3720" />
          <stop offset="1" stopColor="#21191c" />
        </radialGradient>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#ffcf78" />
          <stop offset="1" stopColor="#fe6933" />
        </linearGradient>
        <linearGradient id="fade">
          <stop stopColor="#18191e" />
          <stop offset="1" stopColor="#18191e" stopOpacity="0" />
        </linearGradient>
        <pattern id="grain" width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".65" fill="#160d1c" opacity=".36" />
        </pattern>
        <pattern id="lines" width="6" height="7" patternUnits="userSpaceOnUse">
          <path d="M0 6.5H6" stroke="#9b4026" strokeWidth=".75" />
        </pattern>
        <clipPath id="disc">
          <circle cx="507" cy="132" r="98" />
        </clipPath>
      </defs>
      <rect width="770" height="260" fill="#21191c" />
      <ellipse cx="507" cy="147" rx="414" ry="290" fill="url(#dawn)" />
      {Array.from({ length: 89 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 97) % 760}
          cy={(i * i * 43) % 152}
          r={i % 7 === 0 ? 1 : 0.57}
          fill="#ffd297"
          opacity=".64"
        />
      ))}
      <circle cx="507" cy="132" r="98" fill="url(#sun)" />
      <rect
        x="400"
        y="86"
        width="220"
        height="152"
        fill="url(#lines)"
        clipPath="url(#disc)"
      />
      {ridges.map((d, i) => (
        <path
          key={d}
          d={d + "V260H0Z"}
          fill={["#ae4d30", "#77322b", "#4a2526"][i]}
        />
      ))}
      <path
        fill="#251d23"
        d="M0 260L167 229 243 210 278 193 329 184 355 163 387 162 433 121 459 110 490 79 507 94 518 93 561 128 580 135 621 163 658 178 702 172 770 152V260Z"
      />
      <path
        fill="#a7452c"
        d="M490 79L459 110 433 121 387 162 355 163 328 185 373 173 388 174 448 142 429 148 462 119 477 114Z"
      />
      <path
        fill="#e36737"
        d="M490 79L459 110 433 121 387 162 439 124 463 115 478 97 472 114ZM466 129L443 164 456 151 458 155 478 111ZM507 94L526 130 517 103 560 129 518 93Z"
      />
      <path
        fill="#49262a"
        d="M490 80L479 135 412 216 493 153 505 173 505 131 554 164 509 118ZM523 111L552 153 612 170 557 133Z"
      />
      <path d="M490 82V34" stroke="#35202a" strokeWidth="3" />
      <path
        d="M491 34C507 26 517 45 537 33L530 46 537 56C516 66 509 43 491 54Z"
        fill="#ff5722"
      />
      <path d="M491 34C507 26 517 45 537 33" fill="none" stroke="#ff9f4e" />
      <path
        d="M353 85l8 3 8-6m-38-8 6 2 6-4m276 4 8 3 7-6m-28 16 4 2 6-4"
        fill="none"
        stroke="#351c20"
        strokeWidth="1.7"
      />
      <path
        fill="#17171c"
        d="M0 224L134 185 237 221 311 209 386 191 414 214 476 191 529 188 598 168 642 185 727 134 770 125V260H0Z"
      />
      {Array.from({ length: 70 }, (_, i) => {
        const x = i * 11.3,
          h = ((i * 37) % 31) + 8,
          y = 251 - Math.max(0, x - 536) * 0.39 - 22 * Math.sin(i * 0.26);
        return (
          <path
            key={i}
            transform={"translate(" + x + " " + y + ") scale(" + h / 36 + ")"}
            fill="#101217"
            d="M0 -36L-7 -18H-4L-11 -6H-6L-14 4H14L6 -6H11L4 -18H7Z"
          />
        );
      })}
      <path
        fill="#101217"
        d="M0 260L0 243 125 228 252 248 370 225 480 243 592 213 656 185 715 168 770 145V260Z"
      />
      <rect width="770" height="260" fill="url(#grain)" />
      <rect width="395" height="260" fill="url(#fade)" />
    </svg>
  );
}
