"use client";

import type { HubunganKK, JenisKelamin } from "@prisma/client";
import { UserCheck } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export interface MemberFormValue {
  namaLengkap: string;
  nik: string;
  jenisKelamin: JenisKelamin;
  tanggalLahir: string;
  hubunganKk: HubunganKK;
  noHp: string;
  createAccount: boolean;
  email: string;
  password: string;
}

export function createEmptyMemberForm(isFirst: boolean): MemberFormValue {
  return {
    namaLengkap: "",
    nik: "",
    jenisKelamin: "LAKI_LAKI",
    tanggalLahir: "",
    hubunganKk: isFirst ? "KEPALA_KELUARGA" : "ANGGOTA",
    noHp: "",
    createAccount: true,
    email: "",
    password: "",
  };
}

interface MemberFieldsProps {
  idPrefix: string;
  value: MemberFormValue;
  onChange: (patch: Partial<MemberFormValue>) => void;
  allowAccountToggle?: boolean;
}

export function MemberFields({
  idPrefix,
  value,
  onChange,
  allowAccountToggle = true,
}: MemberFieldsProps) {
  return (
    <FieldGroup className="gap-3.5">
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-nama`}>Nama Lengkap</FieldLabel>
        <Input
          id={`${idPrefix}-nama`}
          required
          value={value.namaLengkap}
          onChange={(event) => onChange({ namaLengkap: event.target.value })}
          placeholder="Sesuai KTP / KK"
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-nik`}>NIK (16 angka)</FieldLabel>
        <Input
          id={`${idPrefix}-nik`}
          inputMode="numeric"
          maxLength={16}
          required
          value={value.nik}
          onChange={(event) =>
            onChange({
              nik: event.target.value.replace(/\D/g, "").slice(0, 16),
            })
          }
          placeholder="Contoh: 3201010101900001"
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field>
          <FieldLabel htmlFor={`${idPrefix}-jk`}>Jenis Kelamin</FieldLabel>
          <Select
            value={value.jenisKelamin}
            onValueChange={(val) =>
              onChange({ jenisKelamin: val as JenisKelamin })
            }
          >
            <SelectTrigger id={`${idPrefix}-jk`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="LAKI_LAKI">Laki-laki</SelectItem>
                <SelectItem value="PEREMPUAN">Perempuan</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <FieldLabel htmlFor={`${idPrefix}-tgl`}>Tanggal Lahir</FieldLabel>
          <Input
            id={`${idPrefix}-tgl`}
            type="date"
            required
            value={value.tanggalLahir}
            onChange={(event) =>
              onChange({ tanggalLahir: event.target.value })
            }
          />
        </Field>
      </div>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-hubungan`}>
          Hubungan dalam KK
        </FieldLabel>
        <Select
          value={value.hubunganKk}
          onValueChange={(val) => onChange({ hubunganKk: val as HubunganKK })}
        >
          <SelectTrigger id={`${idPrefix}-hubungan`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="KEPALA_KELUARGA">Kepala Keluarga</SelectItem>
              <SelectItem value="ANGGOTA">Anggota Keluarga</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <Field>
        <FieldLabel htmlFor={`${idPrefix}-noHp`}>
          Nomor HP / WhatsApp (Opsional)
        </FieldLabel>
        <Input
          id={`${idPrefix}-noHp`}
          type="tel"
          value={value.noHp}
          onChange={(event) => onChange({ noHp: event.target.value })}
          placeholder="0812xxxxxxxx"
        />
      </Field>

      {allowAccountToggle && (
        <Field
          orientation="horizontal"
          className="rounded-lg border bg-muted p-3"
        >
          <div className="flex flex-1 flex-col gap-0.5">
            <FieldLabel htmlFor={`${idPrefix}-createAccount`}>
              Buatkan akun login aplikasi
            </FieldLabel>
            <FieldDescription className="text-xs">
              Aktifkan bila anggota ini akan masuk memakai email &amp; sandi.
            </FieldDescription>
          </div>
          <Switch
            id={`${idPrefix}-createAccount`}
            checked={value.createAccount}
            onCheckedChange={(checked) =>
              onChange({
                createAccount: checked,
                ...(checked ? {} : { email: "", password: "" }),
              })
            }
          />
        </Field>
      )}

      {value.createAccount ? (
        <>
          <Field>
            <FieldLabel htmlFor={`${idPrefix}-email`}>
              Alamat Email (untuk Masuk)
            </FieldLabel>
            <Input
              id={`${idPrefix}-email`}
              type="email"
              required
              value={value.email}
              onChange={(event) => onChange({ email: event.target.value })}
              placeholder="nama@email.com"
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={`${idPrefix}-password`}>
              Kata Sandi (min. 6 karakter)
            </FieldLabel>
            <PasswordInput
              id={`${idPrefix}-password`}
              required
              value={value.password}
              onChange={(event) => onChange({ password: event.target.value })}
              placeholder="Buat kata sandi"
            />
          </Field>
        </>
      ) : (
        <Alert variant="info">
          <UserCheck />
          <AlertDescription className="text-xs">
            Hanya dicatat sebagai data penduduk di KK tanpa akun login. Akun
            login tetap bisa dibuatkan nanti lewat menu Anggota Keluarga.
          </AlertDescription>
        </Alert>
      )}
    </FieldGroup>
  );
}
