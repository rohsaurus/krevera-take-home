import json
import os

from utils import add_cors, convert_decimals, ensure_table_exists, get_db


def lambda_handler(event, context):
    db = get_db()
    META_TABLE = os.environ.get("META_TABLE", "MoldingMachineDataIngestMetadata")

    try:
        table = ensure_table_exists(db, META_TABLE, "url")
        response = table.scan()
        items = response.get("Items", [])
        items = convert_decimals(items)
        return add_cors({"statusCode": 200, "body": json.dumps({"items": items})})
    except Exception as e:
        return add_cors({"statusCode": 500, "body": json.dumps({"error": str(e)})})
