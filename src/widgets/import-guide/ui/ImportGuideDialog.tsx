import { FolderInput, Images, RefreshCw, SearchCheck } from 'lucide-react'

import { Button } from '@/shared/ui/Button'
import { Modal } from '@/shared/ui/Modal'

interface ImportGuideDialogProps {
  onClose: () => void
}

export function ImportGuideDialog({ onClose }: ImportGuideDialogProps) {
  return (
    <Modal
      title="Добавить игры по фотографии"
      description="Импорт выполняет любая MCP-совместимая vision-модель, локальный сервер LLM не нужен."
      onClose={onClose}
    >
      <div className="modal__body import-guide">
        <div className="import-guide__step">
          <span>
            <FolderInput size={20} />
          </span>
          <div>
            <small>Шаг 1</small>
            <h3>Положите фотографии в папку</h3>
            <code>raw-images/</code>
            <p>Подходят JPG, PNG и WebP. Исходные файлы останутся без изменений.</p>
          </div>
        </div>
        <div className="import-guide__step">
          <span>
            <SearchCheck size={20} />
          </span>
          <div>
            <small>Шаг 2</small>
            <h3>Запустите skill или MCP prompt</h3>
            <code>/skill:import-board-games</code>
            <p>
              Он распознает коробки, найдёт данные на Nastolio, Tesera и BGG и сохранит обложки.
            </p>
          </div>
        </div>
        <div className="import-guide__step">
          <span>
            <RefreshCw size={20} />
          </span>
          <div>
            <small>Шаг 3</small>
            <h3>Обновите коллекцию</h3>
            <code>public/board-games/</code>
            <p>После импорта обновите страницу или нажмите кнопку обновления рядом с поиском.</p>
          </div>
        </div>
        <div className="import-guide__note">
          <Images size={18} />
          <p>
            Для лучшего результата фотографируйте коробки так, чтобы названия читались без
            увеличения. Если BGG покажет проверку безопасности, пройдите её вручную в открытом
            браузере — пароль и cookie не потребуются.
          </p>
        </div>
      </div>
      <footer className="modal__footer">
        <Button onClick={onClose}>Понятно</Button>
      </footer>
    </Modal>
  )
}
