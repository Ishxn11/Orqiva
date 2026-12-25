import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

function AnimatedNumber({ value = 0, duration = 0.65 }) {
    const spanRef = useRef(null);
    const target = Number(value) || 0;

    useGSAP(
        () => {
            const el = spanRef.current;
            if (!el) return;

            const prefersReduced = window.matchMedia(
                "(prefers-reduced-motion: reduce)"
            ).matches;

            if (prefersReduced || target === 0) {
                el.textContent = String(target);
                return;
            }

            const counter = { val: 0 };
            gsap.to(counter, {
                val: target,
                duration,
                ease: "power2.out",
                onUpdate: () => {
                    el.textContent = String(Math.round(counter.val));
                }
            });
        },
        { dependencies: [target, duration] }
    );

    return <span ref={spanRef}>{target}</span>;
}

export default AnimatedNumber;
