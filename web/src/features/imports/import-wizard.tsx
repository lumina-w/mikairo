import { Stack } from '@/shared/ui/atoms/stack';
import { Inline } from '@/shared/ui/atoms/inline';
import { ContentSection } from '@/shared/ui/molecules/content-section';
import { Download, FileUp } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useOnline } from '@/shared/hooks/use-online';
import { Button } from '@/shared/ui/atoms/button';
import { HiddenFileInput } from '@/shared/ui/atoms/hidden-file-input';
import { StepIndicator } from '@/shared/ui/molecules/step-indicator';
import { ImportPreviewTable } from '@/shared/ui/organisms/import-preview-table';
import { Banner } from '@/shared/ui/molecules/banner';
import { toast } from '@/shared/ui/organisms/toast-store';
import {
  checkCsvFile,
  downloadTemplate,
  useConfirmImport,
  useUploadImport,
  type ImportJob,
} from '@/features/imports/use-imports';

/**
 * CSV import in three steps (15f, 3j): template, upload with client checks,
 * preview with per-row errors from the server, then "Import N". Online only.
 */
export function ImportWizard({ onDone }: { onDone?: (created: number) => void }) {
  const { t } = useTranslation('settings');
  const online = useOnline();
  const upload = useUploadImport();
  const confirm = useConfirmImport();
  const [fileError, setFileError] = useState<string | null>(null);
  const [job, setJob] = useState<ImportJob | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const step = job ? 3 : 2;

  async function onFile(file: File | undefined) {
    if (!file) return;
    const problem = checkCsvFile(file);
    setFileError(problem ? t(`import.fileErrors.${problem}`) : null);
    if (problem) return;
    try {
      setJob(await upload.mutateAsync(file));
    } catch {
      setJob(null);
    }
  }

  if (!online) return <Banner variant="offline">{t('import.online')}</Banner>;

  return (
    <Stack gap="5">
      <StepIndicator
        labels={[t('import.step1'), t('import.step2'), t('import.step3')]}
        step={step}
        label={t('import.title')}
      />
      <Inline variant="spaced">
        <Button
          variant="secondary"
          icon={<Download size={18} strokeWidth={1.75} aria-hidden="true" />}
          onClick={() => void downloadTemplate()}
        >
          {t('import.download')}
        </Button>
        <HiddenFileInput
          ref={inputRef}
          id={inputId}
          accept=".csv,text/csv"
          aria-label={t('import.choose')}
          tabIndex={-1}
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
        <Button
          icon={<FileUp size={18} strokeWidth={1.75} aria-hidden="true" />}
          loading={upload.isPending}
          onClick={() => inputRef.current?.click()}
        >
          {t('import.choose')}
        </Button>
      </Inline>
      {fileError ? <Banner variant="error">{fileError}</Banner> : null}
      {upload.isError ? (
        <Banner variant="error">{upload.error.message || t('common:networkError')}</Banner>
      ) : null}
      {job ? (
        <ContentSection
          id="import-preview"
          title={t('import.fileMeta', {
            rows: job.total_rows,
            ok: job.valid_rows,
            errors: job.total_rows - job.valid_rows,
          })}
        >
          <ImportPreviewTable job={job} />
          <Button
            size={48}
            disabled={job.valid_rows === 0}
            loading={confirm.isPending}
            onClick={() =>
              void confirm
                .mutateAsync({
                  id: job.id,
                  mode: job.valid_rows === job.total_rows ? 'all' : 'valid_only',
                })
                .then((result) => {
                  const created = result.created_ids.length;
                  toast.success(t('import.done', { count: created }));
                  // Back to the first step: a confirmed job cannot be confirmed again (409).
                  setJob(null);
                  onDone?.(created);
                })
                .catch(() => toast.error(t('errors:general.title')))
            }
          >
            {t('import.confirm', { count: job.valid_rows })}
          </Button>
        </ContentSection>
      ) : null}
    </Stack>
  );
}
