import os
from decimal import Decimal

import boto3
from botocore.exceptions import ClientError


ENDPOINT_URL = os.environ.get("AWS_ENDPOINT_URL")
if not ENDPOINT_URL:
    hostname = os.environ.get("LOCALSTACK_HOSTNAME", "localhost")
    ENDPOINT_URL = f"http://{hostname}:4566"


def convert_decimals(obj):
    # convert decimal objects to float for proper json serailization with recursion
    if isinstance(obj, list):
        return [convert_decimals(item) for item in obj]
    elif isinstance(obj, dict):
        return {k: convert_decimals(v) for k, v in obj.items()}
    elif isinstance(obj, Decimal):
        return float(obj)
    else:
        return obj


def get_db():
    region = os.environ.get("AWS_REGION", "us-east-1")
    return boto3.resource("dynamodb", endpoint_url=ENDPOINT_URL, region_name=region)


def get_s3():
    region = os.environ.get("AWS_REGION", "us-east-1")
    return boto3.client("s3", endpoint_url=ENDPOINT_URL, region_name=region)


def ensure_table_exists(db, table_name, pk, sk=None):
    # checks if a table exists, and creates it if not
    try:
        table = db.Table(table_name)
        table.load()
        return table
    except ClientError as e:
        if e.response["Error"]["Code"] == "ResourceNotFoundException":
            key_schema = [{"AttributeName": pk, "KeyType": "HASH"}]
            attr_defs = [{"AttributeName": pk, "AttributeType": "S"}]
            if sk:
                key_schema.append({"AttributeName": sk, "KeyType": "RANGE"})
                attr_defs.append({"AttributeName": sk, "AttributeType": "S"})
            new_table = db.create_table(
                TableName=table_name,
                KeySchema=key_schema,
                AttributeDefinitions=attr_defs,
                BillingMode="PAY_PER_REQUEST",
            )
            new_table.wait_until_exists()
            return new_table
        raise e


def add_cors(response):
    # Ensure 'headers' exists in the response dictionary
    if "headers" not in response:
        response["headers"] = {}

    response["headers"].update(
        {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token",
            "Access-Control-Allow-Methods": "OPTIONS,POST,GET",
        }
    )
    return response
