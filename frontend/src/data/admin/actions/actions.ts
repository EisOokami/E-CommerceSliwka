"use server";

import { revalidatePath } from "next/cache";
import { mutateData } from "../services/mutateData";
import { adminRequest } from "../services/server";
import { actionResult } from "../services/actionResult";
import type {
    GenerateDescriptionInput,
    GeneratedDescription,
    AutofillProductInput,
    ProductSuggestions,
} from "@/interfaces/admin/ai";
import type {
    ProductInput,
    OrderStatus,
    AdminInput,
    StoreSettings,
    Reauthentication,
} from "@/interfaces/admin/api";

export async function saveProduct(input: ProductInput, id?: string) {
    const result = await mutateData<{
        id: string;
    }>(
        id ? "PATCH" : "POST",
        "/products" + (id ? "/" + encodeURIComponent(id) : ""),
        input,
    );

    if (result.ok) {
        revalidatePath("/");
        revalidatePath("/catalog");
        revalidatePath("/admin/products");
    }

    return result;
}

export async function deleteProduct(id: string, _reauth: Reauthentication) {
    const result = await mutateData(
        "DELETE",
        "/products/" + encodeURIComponent(id),
        {
            _reauth,
        },
    );

    if (result.ok) {
        revalidatePath("/");
        revalidatePath("/catalog");
        revalidatePath("/admin/products");
    }

    return result;
}

export async function updateOrder(id: string, deliveryStatus: OrderStatus) {
    return mutateData("PATCH", "/orders/" + encodeURIComponent(id), {
        deliveryStatus,
    });
}

export async function updateCustomer(id: string, blocked: boolean) {
    return mutateData("PATCH", "/users/" + encodeURIComponent(id), { blocked });
}

export async function deleteCustomer(id: string, _reauth: Reauthentication) {
    return mutateData("DELETE", "/users/" + encodeURIComponent(id), {
        _reauth,
    });
}

export async function saveAdmin(
    input: AdminInput,
    _reauth: Reauthentication,
    id?: string,
) {
    return mutateData<{
        id: string;
    }>(
        id ? "PATCH" : "POST",
        "/admins" + (id ? "/" + encodeURIComponent(id) : ""),
        { ...input, _reauth },
    );
}

export async function deleteAdmin(id: string, _reauth: Reauthentication) {
    return mutateData("DELETE", "/admins/" + encodeURIComponent(id), {
        _reauth,
    });
}

export async function revokeManagedSession(
    id: string,
    sessionId: string,
    _reauth: Reauthentication,
) {
    return mutateData(
        "DELETE",
        "/admins/" +
            encodeURIComponent(id) +
            "/sessions/" +
            encodeURIComponent(sessionId),
        { _reauth },
    );
}

export async function saveSettings(
    input: StoreSettings,
    _reauth: Reauthentication,
) {
    return mutateData<StoreSettings>("PATCH", "/settings", {
        ...input,
        _reauth,
    });
}

export async function autofillProduct(input: AutofillProductInput) {
    return actionResult(() =>
        adminRequest<ProductSuggestions>("/ai/autofill-product", {
            method: "POST",
            body: input,
            writeCookies: true,
            signal: AbortSignal.timeout(30000),
        }),
    );
}

export async function generateProductDescription(
    input: GenerateDescriptionInput,
) {
    return actionResult(() =>
        adminRequest<GeneratedDescription>("/ai/generate-description", {
            method: "POST",
            body: input,
            writeCookies: true,
        }),
    );
}
