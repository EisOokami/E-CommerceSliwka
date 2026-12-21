export default function OrderCardSkeleton() {
    return (
        <div className="w-full animate-pulse overflow-hidden rounded-xl border border-gray-200 bg-white text-left shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="p-4 sm:px-6 sm:py-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <div className="h-5 w-40 rounded-md bg-gray-200 sm:w-52"></div>
                            <div className="h-6 w-24 rounded-full bg-gray-100"></div>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="h-3.5 w-3.5 rounded bg-gray-200"></div>
                            <div className="h-3.5 w-32 rounded bg-gray-100"></div>
                        </div>
                    </div>
                    <div className="flex items-baseline justify-between border-t border-gray-100 pt-2.5 sm:block sm:border-0 sm:pt-0 sm:text-right">
                        <div className="h-3 w-9 rounded bg-gray-100 sm:ml-auto"></div>
                        <div className="mt-1 h-6 w-20 rounded-md bg-gray-200 sm:ml-auto"></div>
                    </div>
                </div>
                <div className="mt-3.5 flex flex-wrap items-center gap-3">
                    <div className="h-3.5 w-16 rounded bg-gray-100"></div>
                    <div className="h-3.5 w-32 rounded bg-gray-100"></div>
                    <div className="h-3.5 w-28 rounded bg-gray-100"></div>
                </div>
                <div className="mt-3.5 flex items-center gap-2">
                    <div className="h-4 w-4 rounded bg-gray-200"></div>
                    <div className="h-3.5 w-20 rounded bg-gray-100"></div>
                </div>
            </div>
        </div>
    );
}
