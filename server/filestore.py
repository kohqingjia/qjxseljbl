"""Small file-backed stand-in for the few Firestore calls the game uses, for hosting outside Google Cloud.

Enabled by setting DATA_DIR. One file per document: DATA_DIR/<collection>/<id>.pkl
"""
import os
import pickle
import threading
from pathlib import Path
from urllib.parse import quote


class _Snap:
    def __init__(self, data):
        self.exists = data is not None
        self._data = data

    def to_dict(self):
        return self._data


class _Doc:
    def __init__(self, store, path: Path):
        self._store, self._path = store, path

    def get(self, timeout=None, transaction=None):
        with self._store.lock:
            try:
                return _Snap(pickle.loads(self._path.read_bytes()))
            except FileNotFoundError:
                return _Snap(None)

    def set(self, data: dict):
        with self._store.lock:
            self._path.parent.mkdir(parents=True, exist_ok=True)
            tmp = self._path.with_suffix(".tmp")
            tmp.write_bytes(pickle.dumps(data))
            os.replace(tmp, self._path)

    def update(self, fields: dict):
        with self._store.lock:
            self.set({**(self.get().to_dict() or {}), **fields})


class _Collection:
    def __init__(self, store, name: str):
        self._store, self._dir = store, store.root / name

    def document(self, doc_id: str) -> _Doc:
        return _Doc(self._store, self._dir / (quote(str(doc_id), safe="") + ".pkl"))


class _Tx:
    """Writes apply straight away; callers hold FileStore.lock for the whole operation."""

    def set(self, ref: _Doc, data: dict):
        ref.set(data)

    def update(self, ref: _Doc, fields: dict):
        ref.update(fields)


class FileStore:
    def __init__(self, root: str):
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)
        self.lock = threading.RLock()

    def collection(self, name: str) -> _Collection:
        return _Collection(self, name)

    def transaction(self) -> _Tx:
        return _Tx()
