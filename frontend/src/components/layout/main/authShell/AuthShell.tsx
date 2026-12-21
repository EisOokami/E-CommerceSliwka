"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import AppImage from "@/components/ui/main/appImage/AppImage";
import { AuthShellProps } from "./AuthShell.interfaces";

export default function AuthShell({
    pageData,
    children,
}: Readonly<AuthShellProps>) {
    const slides = [
        {
            image: pageData.banner.url,
            alt: pageData.banner.alternativeText ?? pageData.link.text,
            headingTop: "Curated Tech,",
            headingBottom: "Effortless Shopping.",
            subtitle:
                "Sign in to track orders, save favorites, and manage your account seamlessly.",
        },
        {
            image: "/home-page/apple-airpods-max-2024-midnight.png",
            alt: "Flagship headphones",
            headingTop: "Studio Sound,",
            headingBottom: "Everywhere You Go.",
            subtitle:
                "Explore flagship headphones and audio gear crafted for everyday listening.",
        },
        {
            image: "/home-page/ILCE7KB.RU2-489-600x600.png",
            alt: "Mirrorless camera",
            headingTop: "Capture Every Detail,",
            headingBottom: "Built to Create.",
            subtitle:
                "Discover cameras, laptops, and smart devices curated for modern workflows.",
        },
    ];

    const [activeSlide, setActiveSlide] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const dragStartX = useRef<number | null>(null);
    const dragStartY = useRef<number | null>(null);

    useEffect(() => {
        if (isPaused) {
            return;
        }

        const timer = setInterval(() => {
            setActiveSlide((prev) => (prev + 1) % slides.length);
        }, 5000);

        return () => clearInterval(timer);
    }, [isPaused, activeSlide, slides.length]);

    const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
        if ((event.target as HTMLElement).closest("a, button")) {
            return;
        }

        dragStartX.current = event.clientX;
        dragStartY.current = event.clientY;

        setIsPaused(true);
    };

    const handlePointerUp = (event: PointerEvent<HTMLElement>) => {
        if (dragStartX.current === null || dragStartY.current === null) {
            return;
        }

        const deltaX = event.clientX - dragStartX.current;
        const deltaY = event.clientY - dragStartY.current;

        dragStartX.current = null;
        dragStartY.current = null;

        if (Math.abs(deltaX) >= 40 && Math.abs(deltaX) > Math.abs(deltaY)) {
            setActiveSlide((prev) =>
                deltaX < 0
                    ? (prev + 1) % slides.length
                    : (prev - 1 + slides.length) % slides.length,
            );
        }

        if (event.pointerType !== "mouse") {
            setIsPaused(false);
        }
    };

    const handlePointerCancel = () => {
        dragStartX.current = null;
        dragStartY.current = null;

        setIsPaused(false);
    };

    const currentSlide = slides[activeSlide] ?? slides[0];

    return (
        <div className="grid flex-1 w-full grid-cols-1 bg-white lg:grid-cols-2">
            <section
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
                onPointerDown={handlePointerDown}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerCancel}
                className="relative flex min-h-[260px] touch-pan-y select-none cursor-grab flex-col justify-between overflow-hidden bg-[#211C24] p-6 text-white active:cursor-grabbing sm:min-h-[300px] sm:p-8 lg:min-h-0 lg:p-10 xl:p-14"
            >
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.11),transparent_65%)]"
                />

                {slides.map((slide, index) => (
                    <div
                        key={slide.image}
                        aria-hidden={index !== activeSlide}
                        className={`pointer-events-none absolute inset-0 flex items-center justify-center p-8 transition-opacity duration-500 sm:p-10 lg:p-14 ${
                            index === activeSlide ? "opacity-100" : "opacity-0"
                        }`}
                    >
                        <AppImage
                            src={slide.image}
                            alt={slide.alt}
                            width={1000}
                            height={1000}
                            priority={index === 0}
                            className="max-h-[180px] w-auto object-contain opacity-95 drop-shadow-[0_28px_48px_rgba(0,0,0,0.45)] sm:max-h-[220px] lg:max-h-[480px]"
                        />
                    </div>
                ))}

                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/15"
                />

                <div className="relative z-10 flex items-center justify-between gap-3">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-2.5 text-white"
                    >
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white p-1 shadow-sm">
                            <Image
                                src="/icon.ico"
                                alt="Sliwka"
                                width={22}
                                height={22}
                                className="h-5 w-5 object-contain"
                            />
                        </span>
                        <span className="text-base font-semibold tracking-tight">
                            Sliwka
                        </span>
                    </Link>
                </div>

                <div className="relative z-10 space-y-4 lg:space-y-5">
                    <div className="space-y-1.5 lg:space-y-2.5">
                        <h2 className="text-xl font-semibold leading-tight tracking-[-0.02em] text-white sm:text-2xl lg:text-3xl xl:text-4xl">
                            {currentSlide.headingTop}
                            <br />
                            {currentSlide.headingBottom}
                        </h2>
                        <p className="max-w-md text-xs leading-relaxed text-gray-300 sm:text-sm">
                            {currentSlide.subtitle}
                        </p>
                    </div>
                    <div
                        className="flex items-center gap-2"
                        role="tablist"
                        aria-label="Featured showcase slides"
                    >
                        {slides.map((slide, index) => {
                            const isActive = index === activeSlide;

                            return (
                                <button
                                    key={slide.image}
                                    type="button"
                                    aria-label={`Show slide ${index + 1}`}
                                    aria-pressed={isActive}
                                    onClick={() => setActiveSlide(index)}
                                    className="py-2 focus-visible:outline-none"
                                >
                                    <span
                                        className={`block h-1 rounded-full transition-all duration-300 ${
                                            isActive
                                                ? "w-8 bg-white"
                                                : "w-4 bg-white/30 hover:bg-white/50"
                                        }`}
                                    />
                                </button>
                            );
                        })}
                    </div>
                </div>
            </section>

            <section className="flex min-w-0 flex-col bg-white">
                <div className="flex flex-1 flex-col justify-center px-6 py-10 sm:px-12 lg:px-16 xl:px-24">
                    <div className="mx-auto w-full max-w-[420px]">
                        {children}
                    </div>
                </div>
            </section>
        </div>
    );
}
