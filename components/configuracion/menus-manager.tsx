"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, Plus, Pencil, Save } from "lucide-react";
import { createMenuAction, updateMenuAction } from "@/actions/menus.actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import type { Menu } from "@/types";

function MenuFormFields({ menu }: { menu?: Menu }) {
  const [active, setActive] = useState(menu?.active ?? true);
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="menu-name">Nombre *</Label>
        <Input id="menu-name" name="name" defaultValue={menu?.name} required placeholder="Menú 1" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="menu-description">Descripción *</Label>
        <Textarea id="menu-description" name="description" rows={4} defaultValue={menu?.description} required />
      </div>
      <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
        <Label htmlFor="menu-active" className="font-normal">Menú activo</Label>
        <Switch id="menu-active" checked={active} onCheckedChange={setActive} />
        <input type="hidden" name="active" value={active ? "true" : "false"} />
      </div>
    </div>
  );
}

export function MenusManager({ menus, readOnly }: { menus: Menu[]; readOnly: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [createOpen, setCreateOpen] = useState(false);
  const [editingMenu, setEditingMenu] = useState<Menu | null>(null);

  function handleCreate(formData: FormData) {
    startTransition(async () => {
      const result = await createMenuAction(formData);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      setCreateOpen(false);
    });
  }

  function handleUpdate(id: string, formData: FormData) {
    startTransition(async () => {
      const result = await updateMenuAction(id, formData);
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      toast.success(result.message);
      setEditingMenu(null);
    });
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle>Menús</CardTitle>
          <CardDescription>Descripciones reutilizables para el campo &quot;Descripción del producto&quot;.</CardDescription>
        </div>
        {!readOnly && (
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4" /> Nuevo menú
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nuevo menú</DialogTitle>
              </DialogHeader>
              <form action={handleCreate} className="space-y-4">
                <MenuFormFields />
                <DialogFooter>
                  <Button type="submit" disabled={isPending}>
                    {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Guardar
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </CardHeader>
      <CardContent>
        {menus.length === 0 ? (
          <EmptyState title="Sin menús registrados" description="Cree un menú para reutilizarlo al registrar conduces." />
        ) : (
          <ul className="divide-y divide-border">
            {menus.map((menu) => (
              <li key={menu.id} className="flex items-start justify-between gap-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{menu.name}</p>
                    <Badge variant={menu.active ? "success" : "outline"}>{menu.active ? "Activo" : "Inactivo"}</Badge>
                  </div>
                  <p className="mt-0.5 whitespace-pre-line text-sm text-muted-foreground">{menu.description}</p>
                </div>
                {!readOnly && (
                  <Button variant="ghost" size="icon" onClick={() => setEditingMenu(menu)} aria-label="Editar menú">
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      {editingMenu && (
        <Dialog open={!!editingMenu} onOpenChange={(open) => !open && setEditingMenu(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Editar menú</DialogTitle>
            </DialogHeader>
            <form action={(fd) => handleUpdate(editingMenu.id, fd)} className="space-y-4">
              <MenuFormFields menu={editingMenu} />
              <DialogFooter>
                <Button type="submit" disabled={isPending}>
                  {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Guardar cambios
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}
