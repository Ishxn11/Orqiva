function OrqivaLogo({ size = "md" }) {
    const isLg = size === "lg";
    const boxSize = isLg ? "h-11 w-11 rounded-xl" : "h-9 w-9 rounded-lg";
    const svgSize = isLg ? "h-7 w-7" : "h-5 w-5";
    const textSize = isLg ? "text-2xl" : "text-lg";

    return (
        <div className="inline-flex items-center gap-3 select-none">
            <div
                className={`flex ${boxSize} items-center justify-center bg-zinc-950 text-white ring-1 ring-zinc-900/10 dark:bg-zinc-900 dark:text-white dark:ring-white/15`}
            >
                <svg
                    viewBox="0 0 32 32"
                    fill="none"
                    className={svgSize}
                    aria-hidden="true"
                >
                    <path
                        d="M24 10.6A9.5 9.5 0 0 0 8 10.6M8 21.4A9.5 9.5 0 0 0 24 21.4"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                    />
                    <path
                        d="M6.5 16H17.5M14.2 12.2L18 16L14.2 19.8"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <circle cx="24" cy="16" r="3.2" fill="#3b82f6" />
                </svg>
            </div>

            <span className={`${textSize} font-semibold tracking-tight text-zinc-950 dark:text-white`}>
                Orq<span className="text-blue-600 dark:text-blue-400">iva</span>
            </span>
        </div>
    );
}

export default OrqivaLogo;
