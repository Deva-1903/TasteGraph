"use client";

import { WorldVisibility } from "@prisma/client";
import { useSession } from "next-auth/react";
import { useState } from "react";

import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/trpc/client";

export function WorldsManager() {
  const { data: session } = useSession();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<WorldVisibility>(WorldVisibility.PUBLIC);
  const [selectedWorldId, setSelectedWorldId] = useState("");
  const [selectedUserItemId, setSelectedUserItemId] = useState("");

  const profile = trpc.user.getByUsername.useQuery(
    { username: session?.user.username ?? "" },
    { enabled: Boolean(session?.user.username) }
  );

  const createWorld = trpc.world.create.useMutation({
    onSuccess: () => {
      setName("");
      setDescription("");
      profile.refetch();
    }
  });

  const addEntry = trpc.world.addItem.useMutation({
    onSuccess: () => {
      profile.refetch();
    }
  });

  const removeEntry = trpc.world.removeItem.useMutation({
    onSuccess: () => {
      profile.refetch();
    }
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Create a world</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Lonely winter media" />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </div>
          <div className="space-y-2">
            <Label>Visibility</Label>
            <Select value={visibility} onChange={(e) => setVisibility(e.target.value as WorldVisibility)}>
              <option value={WorldVisibility.PUBLIC}>Public</option>
              <option value={WorldVisibility.PRIVATE}>Private</option>
            </Select>
          </div>
          <Button
            disabled={!name.trim() || createWorld.isPending}
            onClick={() => createWorld.mutate({ name, description, visibility })}
          >
            {createWorld.isPending ? "Creating..." : "Create world"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Add item to world</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {profile.data?.worlds.length ? (
            <>
              <div className="space-y-2">
                <Label>World</Label>
                <Select value={selectedWorldId} onChange={(e) => setSelectedWorldId(e.target.value)}>
                  <option value="">Select world</option>
                  {profile.data.worlds.map((world) => (
                    <option key={world.id} value={world.id}>
                      {world.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Your item</Label>
                <Select value={selectedUserItemId} onChange={(e) => setSelectedUserItemId(e.target.value)}>
                  <option value="">Select item</option>
                  {profile.data.userItems.map((userItem) => (
                    <option key={userItem.id} value={userItem.id}>
                      {userItem.item.title}
                    </option>
                  ))}
                </Select>
              </div>
              <Button
                disabled={!selectedWorldId || !selectedUserItemId || addEntry.isPending}
                onClick={() => addEntry.mutate({ worldId: selectedWorldId, userItemId: selectedUserItemId })}
              >
                {addEntry.isPending ? "Adding..." : "Add entry"}
              </Button>
            </>
          ) : (
            <EmptyState title="No worlds yet" description="Create your first world in the left panel." />
          )}
        </CardContent>
      </Card>

      <div className="lg:col-span-2 space-y-3">
        <h2 className="text-2xl">Your worlds</h2>
        {profile.data?.worlds.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {profile.data.worlds.map((world) => (
              <Card key={world.id}>
                <CardHeader>
                  <CardTitle className="text-lg">{world.name}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm text-muted-foreground">{world.description || "No description"}</p>
                  {world.entries.length ? (
                    <ul className="space-y-2 text-sm">
                      {world.entries.map((entry) => (
                        <li key={entry.id} className="flex items-center justify-between rounded border border-border/70 px-2 py-1">
                          <span>{entry.userItem.item.title}</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeEntry.mutate({ worldId: world.id, userItemId: entry.userItemId })}
                          >
                            Remove
                          </Button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">No items yet. Add one above.</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState title="Create your first world" description="Worlds are thematic constellations like ‘Movies that changed my brain’." />
        )}
      </div>
    </div>
  );
}
