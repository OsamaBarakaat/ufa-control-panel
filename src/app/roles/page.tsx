'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, ShieldPlus, UserPlus } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import {
  Badge,
  Button,
  Card,
  CardGridSkeleton,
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

interface UserItem {
  id: string;
  email: string;
  fullName: string;
  fullNameAr?: string;
  isActive: boolean;
  role: { nameAr: string; key: string };
  coach?: { nameAr: string } | null;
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
  const [fullName, setFullName] = useState('');
  const [roleId, setRoleId] = useState('');
  const [coachId, setCoachId] = useState('');

  const { data: permissions = [] } = useQuery({
    queryKey: ['rbac-permissions'],
    queryFn: async () => {
      const { data } = await apiClient.get<PermissionItem[]>(
        '/rbac/permissions',
      );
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
      setFullName('');
      setCoachId('');
      qc.invalidateQueries({ queryKey: ['rbac-users'] });
    },
  });

  const togglePerm = (id: string) => {
    setSelectedPerms((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <DashboardShell
      title="الأدوار والصلاحيات الديناميكية"
      subtitle="إنشاء وتعديل الأدوار وتوزيع الصلاحيات وإدارة حسابات المدربين والاستقبال والميديا"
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
                      <Badge key={rp.permission.id}>
                        {rp.permission.labelAr}
                      </Badge>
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
                      <span>تعديل الصلاحيات</span>
                    </Button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="font-bold text-white">المستخدمون</h2>
        {usersLoading ? (
          <ListSkeleton count={4} />
        ) : (
          <div className="space-y-2">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm"
              >
                <div>
                  <span className="font-semibold text-white">
                    {u.fullNameAr || u.fullName}
                  </span>
                  <span className="mr-2 text-xs text-zinc-400">
                    ({u.email})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="info">{u.role.nameAr}</Badge>
                  {u.coach ? (
                    <Badge tone="warning">مرتبط بـ {u.coach.nameAr}</Badge>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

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
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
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
    </DashboardShell>
  );
}
