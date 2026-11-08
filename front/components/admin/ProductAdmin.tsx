"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, Plus, Trash2, ToggleLeft } from "lucide-react";
import type { CatalogProductCard } from "@shared/contract";
import type { CategoryRailItem } from "@shared/contract";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createProduct, deleteProduct, setProductActive, updateProduct } from "@/data/admin/products";
import { productFormSchema, type ProductFormValues } from "@/schema/schema";

const EMPTY_FORM: ProductFormValues = {
  name: "", slug: "", description: "", basePrice: "", isActive: true,
  categoryId: "", primaryImageUrl: "", tagIds: "", attributesText: "",
};

interface ProductAdminProps {
  products: CatalogProductCard[];
  categories: CategoryRailItem[];
}

export function ProductAdmin({ products, categories }: ProductAdminProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogProductCard | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const form = useForm<ProductFormValues>({ resolver: zodResolver(productFormSchema), defaultValues: EMPTY_FORM });

  const openCreate = () => { setEditing(null); setError(null); form.reset(EMPTY_FORM); setDialogOpen(true); };
  const openEdit = (p: CatalogProductCard) => {
    setEditing(p); setError(null);
    form.reset({ name: p.name, slug: p.slug, description: "", basePrice: p.price != null ? String(p.price) : "", isActive: true, categoryId: categories[0]?.id ?? "", primaryImageUrl: p.primaryImageUrl ?? "", tagIds: "", attributesText: "" });
    setDialogOpen(true);
  };
  const onSubmit = async (values: ProductFormValues) => {
    setBusy(true); setError(null);
    const res = editing ? await updateProduct(editing.id ?? "", values) : await createProduct(values);
    setBusy(false);
    if (!res.ok) { setError(res.error); return; }
    setDialogOpen(false); router.refresh();
  };
  const toggleActive = async (p: CatalogProductCard) => {
    const res = await setProductActive(p.id ?? "", false);
    if (!res.ok) setError(res.error); else router.refresh();
  };
  const remove = async (id: string) => {
    const res = await deleteProduct(id);
    if (!res.ok) setError(res.error); else { setConfirmDeleteId(null); router.refresh(); }
  };
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Admin — Products</h1>
        <Button onClick={openCreate}><Plus className="size-4" /> New product</Button>
      </div>
      {error && <p className="mb-4 text-sm text-destructive">{error}</p>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <Card key={p.id}>
            <CardHeader><CardTitle className="text-base">{p.name}</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="text-muted-foreground">{p.slug}</p>
              <p>Price: {p.price}</p>
              {p.primaryImageUrl && <img src={p.primaryImageUrl} alt={p.name} className="h-24 w-24 object-cover" />}
              <div className="flex gap-2 pt-2">
                <Button size="sm" variant="outline" onClick={() => openEdit(p)}><Pencil className="size-3" /> Edit</Button>
                <Button size="sm" variant="outline" onClick={() => toggleActive(p)}><ToggleLeft className="size-3" /> Deactivate</Button>
                {confirmDeleteId === p.id ? (
                  <>
                    <Button size="sm" variant="destructive" onClick={() => remove(p.id ?? "")}>Confirm</Button>
                    <Button size="sm" variant="outline" onClick={() => setConfirmDeleteId(null)}>Cancel</Button>
                  </>
                ) : (
                  <Button size="sm" variant="destructive" onClick={() => setConfirmDeleteId(p.id ?? "")}><Trash2 className="size-3" /></Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? "Edit product" : "New product"}</DialogTitle></DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField control={form.control} name="name" render={({ field }) => (<FormItem><FormLabel>Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="slug" render={({ field }) => (<FormItem><FormLabel>Slug</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="description" render={({ field }) => (<FormItem><FormLabel>Description</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="basePrice" render={({ field }) => (<FormItem><FormLabel>Base price</FormLabel><FormControl><Input type="number" step="0.01" {...field} /></FormControl><FormMessage /></FormItem>)} />
<FormField control={form.control} name="categoryId" render={({ field }) => (
                <FormItem><FormLabel>Category</FormLabel>
                  <FormControl>
                    <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={field.value} onChange={field.onChange}>
                      <option value="">Select category</option>
                      {categories.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
                    </select>
                  </FormControl>
                  <FormMessage /></FormItem>)} />
              <FormField control={form.control} name="primaryImageUrl" render={({ field }) => (<FormItem><FormLabel>Primary image URL</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="tagIds" render={({ field }) => (<FormItem><FormLabel>Tag IDs (comma separated)</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="attributesText" render={({ field }) => (<FormItem><FormLabel>Attributes (JSON)</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>)} />
              <FormField control={form.control} name="isActive" render={({ field }) => (<FormItem className="flex items-center gap-2"><FormControl><input type="checkbox" checked={field.value} onChange={field.onChange} className="size-4" /></FormControl><FormLabel className="font-normal">Active</FormLabel></FormItem>)} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={busy}>Cancel</Button>
                <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" />}{editing ? "Save" : "Create"}</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}