"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { FaPause, FaPlay } from "react-icons/fa6";
import styles from "./ProductsCarousel.module.scss";
import { ProductsCarouselProps } from "./ProductsCarousel.interfaces";

import ProductsCarouselSlideSkeleton from "./ProductsCarouselSlideSkeleton";

const ProductsCarouselSlide = dynamic(() => import("./ProductsCarouselSlide"), {
    ssr: false,
    loading: () => <ProductsCarouselSlideSkeleton />,
});

export default function ProductsCarousel({
    productsData,
    options,
}: Readonly<ProductsCarouselProps>) {
    const [isPlaying, setIsPlaying] = useState(true);
    const [emblaRef, emblaApi] = useEmblaCarousel(options, [
        Autoplay({
            playOnInit: true,
            delay: 2000,
            stopOnInteraction: false,
            stopOnMouseEnter: true,
        }),
    ]);

    useEffect(() => {
        const autoplay = emblaApi?.plugins()?.autoplay;

        if (!autoplay) {
            return;
        }

        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            autoplay.stop();

            setIsPlaying(false);
        }
    }, [emblaApi]);

    const toggleAutoplay = () => {
        const autoplay = emblaApi?.plugins()?.autoplay;

        if (!autoplay) {
            return;
        }

        if (isPlaying) {
            autoplay.stop();

            setIsPlaying(false);

            return;
        }

        autoplay.play();

        setIsPlaying(true);
    };

    return (
        <div
            className="w-full m-auto"
            role="region"
            aria-roledescription="carousel"
            aria-label="Featured products"
        >
            <div className="flex justify-end mb-2">
                <button
                    type="button"
                    onClick={toggleAutoplay}
                    aria-label={
                        isPlaying
                            ? "Pause products carousel"
                            : "Play products carousel"
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium border border-gray-300 rounded-md bg-white hover:bg-gray-50 transition"
                >
                    {isPlaying ? (
                        <>
                            <FaPause aria-hidden="true" className="text-xs" />
                            <span>Pause</span>
                        </>
                    ) : (
                        <>
                            <FaPlay aria-hidden="true" className="text-xs" />
                            <span>Play</span>
                        </>
                    )}
                </button>
            </div>
            <div className="overflow-hidden" ref={emblaRef}>
                <div className={styles["embla__container"]}>
                    {productsData.map((product) => (
                        <ProductsCarouselSlide
                            key={product.id}
                            product={product}
                        />
                    ))}
                    {productsData.length < 7 &&
                        productsData.map((product) => (
                            <ProductsCarouselSlide
                                key={product.id + product.id}
                                product={product}
                            />
                        ))}
                </div>
            </div>
        </div>
    );
}
