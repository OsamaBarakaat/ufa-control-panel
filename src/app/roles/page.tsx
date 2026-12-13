'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Eye, EyeOff, KeyRound, ShieldPlus, Trash2, UserPlus } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import {
  Badge,
  Button,
  Card,
  CardGridSkeleton,
  ConfirmModal,
  Field,
  Input,
  ListSkeleton,
  Modal,
  Select,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import type { Coach } from '@/types/domain';

interface PermissionItem {
  id: string;
  code: string;
  module: string;
  labelAr: string;
}

interface RoleItem {
  id: string;
  key: string;
  systemKey: string;
  nameAr: string;
  nameEn: string;
  permissions: Array<{ permission: PermissionItem }>;
  _count: { users: number };
}

interface UserOverride {
  permissionId: string;
  granted: boolean;
  permission: PermissionItem;
}

interface UserItem {
  id: string;
  email: string;
  fullName: string;
  fullNameAr?: string;
  isActive: boolean;
  role: {
    id: string;
    nameAr: string;
    key: string;
    systemKey?: string;
    permissions?: Array<{ permission: PermissionItem }>;
  };
  coach?: { nameAr: string } | null;
  userOverrides?: UserOverride[];
}

export default function RolesPage() {
  const qc = useQueryClient();
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [userModalOpen, setUserModalOpen] = useState(false);

  const [roleKey, setRoleKey] = useState('');
  const [roleNameAr, setRoleNameAr] = useState('');
  const [roleNameEn, setRoleNameEn] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [roleId, setRoleId] = useState('');
  const [coachId, setCoachId] = useState('');

  // Per-user permission override modal state
  const [overrideUser, setOverrideUser] = useState<UserItem | null>(null);
  const [grantedIds, setGrantedIds] = useState<string[]>([]);
  const [revokedIds, setRevokedIds] = useState<string[]>([]);

  // Delete user confirmation state
  const [deleteTargetUser, setDeleteTargetUser] = useState<UserItem | null>(null);

  const { data: permissions = [] } = useQuery({
    queryKey: ['rbac-permissions'],
    queryFn: async () => {
      const { data } = await apiClient.get<PermissionItem[]>('/rbac/permissions');
      return data;
    },
  });

  const { data: roles = [], isLoading: rolesLoading } = useQuery({
    queryKey: ['rbac-roles'],
    queryFn: async () => {
      const { data } = await apiClient.get<RoleItem[]>('/rbac/roles');
      return data;
    },
  });

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['rbac-users'],
    queryFn: async () => {
      const { data } = await apiClient.get<UserItem[]>('/rbac/users');
      return data;
    },
  });

  const { data: coaches = [] } = useQuery({
    queryKey: ['coaches'],
    queryFn: async () => {
      const { data } = await apiClient.get<Coach[]>('/coaches');
      return data;
    },
  });

  const openCreateRole = () => {
    setEditingRoleId(null);
    setRoleKey('');
    setRoleNameAr('');
    setRoleNameEn('');
    setSelectedPerms([]);
    setRoleModalOpen(true);
  };

  const openEditRole = (r: RoleItem) => {
    setEditingRoleId(r.id);
    setRoleKey(r.key);
    setRoleNameAr(r.nameAr);
    setRoleNameEn(r.nameEn);
    setSelectedPerms(r.permissions.map((rp) => rp.permission.id));
    setRoleModalOpen(true);
  };

  const openUserOverrides = (u: UserItem) => {
    setOverrideUser(u);
    const overrides = u.userOverrides ?? [];
    setGrantedIds(overrides.filter((o) => o.granted).map((o) => o.permissionId));
    setRevokedIds(overrides.filter((o) => !o.granted).map((o) => o.permissionId));
  };

  const saveRole = useMutation({
    mutationFn: async () => {
      if (editingRoleId) {
        await apiClient.patch(`/rbac/roles/${editingRoleId}`, {
          nameAr: roleNameAr,
          nameEn: roleNameEn || roleKey,
          permissionIds: selectedPerms,
        });
      } else {
        await apiClient.post('/rbac/roles', {
          key: roleKey,
          nameAr: roleNameAr,
          nameEn: roleNameEn || roleKey,
          permissionIds: selectedPerms,
        });
      }
    },
    onSuccess: () => {
      setRoleModalOpen(false);
      qc.invalidateQueries({ queryKey: ['rbac-roles'] });
    },
  });

  const createUser = useMutation({
    mutationFn: async () => {
      await apiClient.post('/rbac/users', {
        email,
        password,
        fullName,
        fullNameAr: fullName,
        roleId,
        coachId: coachId || undefined,
      });
    },
    onSuccess: () => {
      setUserModalOpen(false);
      setEmail('');
      setPassword('');
      setShowPassword(false);
      setFullName('');
      setCoachId('');
      qc.invalidateQueries({ queryKey: ['rbac-users'] });
    },
  });

  const saveUserOverrides = useMutation({
    mutationFn: async () => {
      if (!overrideUser) return;
      await apiClient.put(`/rbac/users/${overrideUser.id}/permissions`, {
        grantedIds,
        revokedIds,
      });
    },
    onSuccess: () => {
      setOverrideUser(null);
      qc.invalidateQueries({ queryKey: ['rbac-users'] });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      await apiClient.delete(`/rbac/users/${userId}`);
    },
    onSuccess: () => {
      setDeleteTargetUser(null);
      qc.invalidateQueries({ queryKey: ['rbac-users'] });
    },
  });

  const togglePerm = (id: string) => {
    setSelectedPerms((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleUserPermission = (permId: string, inRole: boolean) => {
    if (inRole) {
      // Currently in role: toggling revokes or restores it
      if (revokedIds.includes(permId)) {
        setRevokedIds((prev) => prev.filter((id) => id !== permId));
      } else {
        setRevokedIds((prev) => [...prev, permId]);
        setGrantedIds((prev) => prev.filter((id) => id !== permId));
      }
    } else {
      // Not in role: toggling grants or removes extra grant
      if (grantedIds.includes(permId)) {
        setGrantedIds((prev) => prev.filter((id) => id !== permId));
      } else {
        setGrantedIds((prev) => [...prev, permId]);
        setRevokedIds((prev) => prev.filter((id) => id !== permId));
      }
    }
  };

  const rolePermIdsForOverride = new Set(
    (overrideUser?.role.permissions ?? []).map((rp) => rp.permission.id),
  );

  return (
    <DashboardShell
      title="الأدوار والصلاحيات الديناميكية"
      subtitle="إدارة الأدوار + صلاحيات خاصة لكل حساب مستخدم (منح أو سحب أي صلاحية في أي وقت)"
      actions={
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={openCreateRole}>
            <ShieldPlus className="h-4 w-4" />
            <span>إنشاء دور جديد</span>
          </Button>
          <Button onClick={() => setUserModalOpen(true)}>
            <UserPlus className="h-4 w-4" />
            <span>إنشاء حساب مستخدم</span>
          </Button>
        </div>
      }
    >
      <Card className="space-y-3">
        <h2 className="font-bold text-white">الأدوار الحالية</h2>
        {rolesLoading ? (
          <CardGridSkeleton count={4} cols="grid-cols-1 md:grid-cols-2" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {roles.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{r.nameAr}</span>
                    <Badge tone="info">{r._count.users} مستخدمين</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {r.permissions.map((rp) => (
                      <Badge key={rp.permission.id}>{rp.permission.labelAr}</Badge>
                    ))}
                  </div>
                </div>
                {r.systemKey !== 'SUPER_ADMIN' ? (
                  <div className="pt-2 border-t border-zinc-800/70 flex justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditRole(r)}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>تعديل صلاحيات الدور</span>
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-white">حسابات المستخدمين والصلاحيات الفردية</h2>
        {usersLoading ? (
          <ListSkeleton count={4} />
        ) : (
          <div className="space-y-2">
            {users.map((u) => {
              const extraGrants = (u.userOverrides ?? []).filter((o) => o.granted);
              const revokes = (u.userOverrides ?? []).filter((o) => !o.granted);
              return (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm"
                >
                  <div className="space-y-1">
                    <div>
                      <span className="font-semibold text-white">
                        {u.fullNameAr || u.fullName}
                      </span>
                      <span className="mr-2 text-xs text-zinc-400">({u.email})</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="info">{u.role.nameAr}</Badge>
                      {u.coach ? (
                        <Badge tone="warning">مرتبط بـ {u.coach.nameAr}</Badge>
                      ) : null}
                      {extraGrants.map((g) => (
                        <Badge key={g.permissionId} tone="success">
                          + {g.permission.labelAr}
                        </Badge>
                      ))}
                      {revokes.map((rv) => (
                        <Badge key={rv.permissionId} tone="danger">
                          - {rv.permission.labelAr}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {u.role.systemKey !== 'SUPER_ADMIN' ? (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openUserOverrides(u)}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>صلاحيات مخصصة</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setDeleteTargetUser(u)}
                        title="حذف الحساب"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Role Create/Edit Modal */}
      <Modal
        open={roleModalOpen}
        onClose={() => setRoleModalOpen(false)}
        title={
          editingRoleId
            ? `تعديل صلاحيات الدور — ${roleNameAr}`
            : 'إنشاء دور جديد بصلاحيات مخصصة'
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {!editingRoleId ? (
            <Field label="المعرف (Key)">
              <Input
                placeholder="SUPERVISOR"
                value={roleKey}
                onChange={(e) => setRoleKey(e.target.value)}
              />
            </Field>
          ) : null}
          <Field label="اسم الدور (عربي)">
            <Input
              placeholder="مشرف"
              value={roleNameAr}
              onChange={(e) => setRoleNameAr(e.target.value)}
            />
          </Field>
          <Field label="Role Name (EN)">
            <Input
              placeholder="Supervisor"
              value={roleNameEn}
              onChange={(e) => setRoleNameEn(e.target.value)}
            />
          </Field>
        </div>
        <Field label="الصلاحيات">
          <div className="max-h-56 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3">
            {permissions
              .filter((p) => p.code !== '*')
              .map((p) => (
                <label
                  key={p.id}
                  className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedPerms.includes(p.id)}
                    onChange={() => togglePerm(p.id)}
                    className="accent-orange-500"
                  />
                  <span>{p.labelAr}</span>
                </label>
              ))}
          </div>
        </Field>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setRoleModalOpen(false)}>
            إلغاء
          </Button>
          <Button
            onClick={() => saveRole.mutate()}
            disabled={!roleNameAr || (!editingRoleId && !roleKey) || saveRole.isPending}
          >
            {saveRole.isPending ? 'جاري الحفظ...' : 'حفظ الصلاحيات'}
          </Button>
        </div>
      </Modal>

      {/* Per-User Custom Permission Overrides Modal */}
      <Modal
        open={Boolean(overrideUser)}
        onClose={() => setOverrideUser(null)}
        title={`صلاحيات الحساب — ${overrideUser?.fullNameAr || overrideUser?.fullName || ''}`}
        subtitle={`الدور الأساسي: ${overrideUser?.role.nameAr ?? ''} • يمكنك إضافة أو سحب أي صلاحية لهذا الحساب فقط`}
      >
        {overrideUser ? (
          <div className="space-y-4">
            <div className="max-h-72 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3">
              {permissions
                .filter((p) => p.code !== '*')
                .map((p) => {
                  const inRole = rolePermIdsForOverride.has(p.id);
                  const isGranted = grantedIds.includes(p.id);
                  const isRevoked = revokedIds.includes(p.id);
                  const effective = (inRole && !isRevoked) || isGranted;

                  return (
                    <label
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800/70 px-2.5 py-2 text-xs text-zinc-200 cursor-pointer hover:border-orange-500/50"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={effective}
                          onChange={() => toggleUserPermission(p.id, inRole)}
                          className="accent-orange-500"
                        />
                        <span>{p.labelAr}</span>
                      </span>
                      {isGranted ? (
                        <Badge tone="success">مضافة</Badge>
                      ) : isRevoked ? (
                        <Badge tone="danger">مسحوبة</Badge>
                      ) : inRole ? (
                        <Badge>من الدور</Badge>
                      ) : null}
                    </label>
                  );
                })}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
              <Button variant="ghost" onClick={() => setOverrideUser(null)}>
                إلغاء
              </Button>
              <Button
                onClick={() => saveUserOverrides.mutate()}
                disabled={saveUserOverrides.isPending}
              >
                {saveUserOverrides.isPending ? 'جاري الحفظ...' : 'حفظ صلاحيات الحساب'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Create User Modal with Show Password Icon */}
      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title="إنشاء حساب مستخدم جديد"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="الاسم الكامل">
            <Input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </Field>
          <Field label="البريد الإلكتروني">
            <Input value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="كلمة المرور">
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute inset-y-0 left-0 flex items-center px-3 text-zinc-400 hover:text-orange-400 transition cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
          <Field label="الدور">
            <Select value={roleId} onChange={(e) => setRoleId(e.target.value)}>
              <option value="">اختر الدور...</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nameAr}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="ربط بملف مدرب (اختياري)" className="sm:col-span-2">
            <Select
              value={coachId}
              onChange={(e) => setCoachId(e.target.value)}
            >
              <option value="">بدون ربط (لغير الكباتن)</option>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameAr}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setUserModalOpen(false)}>
            إلغاء
          </Button>
          <Button
            onClick={() => createUser.mutate()}
            disabled={!email || !password || !roleId || createUser.isPending}
          >
            إنشاء الحساب
          </Button>
        </div>
      </Modal>

      {/* Delete User Warning Modal */}
      <ConfirmModal
        open={Boolean(deleteTargetUser)}
        onClose={() => setDeleteTargetUser(null)}
        onConfirm={() =>
          deleteTargetUser && deleteUserMutation.mutate(deleteTargetUser.id)
        }
        loading={deleteUserMutation.isPending}
        title="تأكيد حذف حساب المستخدم"
        message={`هل أنت متأكد من حذف حساب "${deleteTargetUser?.fullNameAr || deleteTargetUser?.fullName}" (${deleteTargetUser?.email}) نهائياً؟`}
      />
    </DashboardShell>
  );
}
