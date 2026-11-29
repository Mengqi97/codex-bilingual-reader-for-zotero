"""Exchange local settings through macOS Keychain; credentials only use stdin."""
import ctypes as C
import json
import sys


def exchange(action, client, payload=None):
    if sys.platform != 'darwin':
        raise RuntimeError('macOS required')
    security = C.CDLL('/System/Library/Frameworks/Security.framework/Security')
    core = C.CDLL('/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation')
    ptr = C.c_void_p
    length = C.c_uint32
    security.SecKeychainFindGenericPassword.argtypes = [ptr, length, C.c_char_p, length, C.c_char_p, C.POINTER(length), C.POINTER(ptr), C.POINTER(ptr)]
    security.SecKeychainFindGenericPassword.restype = C.c_int32
    security.SecKeychainAddGenericPassword.argtypes = [ptr, length, C.c_char_p, length, C.c_char_p, length, C.c_char_p, C.POINTER(ptr)]
    security.SecKeychainAddGenericPassword.restype = C.c_int32
    security.SecKeychainItemModifyAttributesAndData.argtypes = [ptr, ptr, length, C.c_char_p]
    security.SecKeychainItemModifyAttributesAndData.restype = C.c_int32
    security.SecKeychainItemFreeContent.argtypes = [ptr, ptr]
    core.CFRelease.argtypes = [ptr]
    service = b'org.paperlingo.shared-settings.v1'
    account = client.encode('ascii')
    size, data, item = length(), ptr(), ptr()
    status = security.SecKeychainFindGenericPassword(None, len(service), service, len(account), account, C.byref(size), C.byref(data), C.byref(item))
    if status not in (0, -25300):
        raise RuntimeError('Keychain access denied or unavailable')
    try:
        if action == 'read':
            return json.loads(C.string_at(data, size.value)) if status == 0 else None
        encoded = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        if len(encoded) > 65536 or payload.get('version') != 1 or payload.get('source') != client:
            raise ValueError('Invalid shared configuration')
        if status == 0:
            result = security.SecKeychainItemModifyAttributesAndData(item, None, len(encoded), encoded)
        else:
            result = security.SecKeychainAddGenericPassword(None, len(service), service, len(account), account, len(encoded), encoded, None)
        if result != 0:
            raise RuntimeError('Cannot save shared configuration')
        return {'ok': True}
    finally:
        if data:
            security.SecKeychainItemFreeContent(None, data)
        if item:
            core.CFRelease(item)


if __name__ == '__main__':
    try:
        action, client = sys.argv[1:]
        if action not in ('read', 'write') or client not in ('desktop', 'zotero'):
            raise ValueError('Invalid request')
        text = sys.stdin.read(65537) if action == 'write' else ''
        if len(text) > 65536:
            raise ValueError('Request too large')
        print(json.dumps(exchange(action, client, json.loads(text) if text else None), ensure_ascii=False))
    except Exception:
        print('Unable to access macOS Keychain shared configuration.', file=sys.stderr)
        sys.exit(1)
