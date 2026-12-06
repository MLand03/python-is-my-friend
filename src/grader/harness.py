import sys, io, json, traceback

def __pimf_run(code, stdin, entry, args_json):
    out = io.StringIO()
    saved = (sys.stdin, sys.stdout, sys.stderr)
    sys.stdin, sys.stdout, sys.stderr = io.StringIO(stdin), out, out
    scope = {"__name__": "__main__"}
    result, error = None, None
    try:
        exec(compile(code, "<주문서>", "exec"), scope)
        if entry:
            fn = scope.get(entry)
            if not callable(fn):
                raise NameError(f"함수 '{entry}'를 찾을 수 없어요. 이름을 확인하세요.")
            result = fn(*json.loads(args_json))
    except SystemExit as e:
        if e.code not in (None, 0):
            error = f"SystemExit: {e.code}"
    except BaseException as e:
        tb = e.__traceback__.tb_next if e.__traceback__ else None
        error = "".join(traceback.format_exception(type(e), e, tb)).strip()
    finally:
        sys.stdin, sys.stdout, sys.stderr = saved
    try:
        result_json = json.dumps(result, ensure_ascii=False)
    except Exception:
        result_json = json.dumps(repr(result), ensure_ascii=False)
    return json.dumps({"stdout": out.getvalue(), "error": error, "result": result_json}, ensure_ascii=False)
