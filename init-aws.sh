#!/bin/bash

# Create S3 Bucket
awslocal s3 mb s3://krevera-data-exports

# Configure CORS for the bucket
awslocal s3api put-bucket-cors --bucket krevera-data-exports --cors-configuration '{
    "CORSRules": [
        {
            "AllowedHeaders": ["*"],
            "AllowedMethods": ["GET", "PUT", "POST", "HEAD"],
            "AllowedOrigins": ["*"],
            "ExposeHeaders": ["ETag"]
        }
    ]
}'

# Create DynamoDB Tables
awslocal dynamodb create-table \
    --table-name MoldingMachineData \
    --key-schema AttributeName=machine_id,KeyType=HASH AttributeName=timestamp,KeyType=RANGE \
    --attribute-definitions AttributeName=machine_id,AttributeType=S AttributeName=timestamp,AttributeType=S \
    --billing-mode PAY_PER_REQUEST

awslocal dynamodb create-table \
    --table-name MoldingMachineDataIngestMetadata \
    --key-schema AttributeName=url,KeyType=HASH \
    --attribute-definitions AttributeName=url,AttributeType=S \
    --billing-mode PAY_PER_REQUEST

# Ingest Function
awslocal lambda create-function \
    --function-name ingest-handler \
    --runtime python3.11 \
    --handler ingest.lambda_handler \
    --role arn:aws:iam::000000000000:role/lambda-role \
    --zip-file fileb:///etc/localstack/init/ready.d/zips/ingest.zip \
    --memory-size 1024 \
    --timeout 300 \
    --environment "Variables={DATA_TABLE=MoldingMachineData,META_TABLE=MoldingMachineDataIngestMetadata}"

# Metadata Function
awslocal lambda create-function \
    --function-name metadata-handler \
    --runtime python3.11 \
    --handler list_metadata.lambda_handler \
    --role arn:aws:iam::000000000000:role/lambda-role \
    --zip-file fileb:///etc/localstack/init/ready.d/zips/metadata.zip \
    --environment "Variables={META_TABLE=MoldingMachineDataIngestMetadata}"

# Data Retrieval Function
awslocal lambda create-function \
    --function-name data-handler \
    --runtime python3.11 \
    --handler get_data.lambda_handler \
    --role arn:aws:iam::000000000000:role/lambda-role \
    --zip-file fileb:///etc/localstack/init/ready.d/zips/data.zip \
    --memory-size 1024 \
    --timeout 300 \
    --environment "Variables={DATA_TABLE=MoldingMachineData}"

# Create API Gateway
API_ID=$(awslocal apigateway create-rest-api --name 'IndustryAPI' --query 'id' --output text)
PARENT_ID=$(awslocal apigateway get-resources --rest-api-id $API_ID --query 'items[0].id' --output text)


awslocal apigateway put-gateway-response \
    --rest-api-id $API_ID \
    --response-type DEFAULT_4XX \
    --response-parameters '{"gatewayresponse.header.Access-Control-Allow-Origin": "'\''*'\''"}'

awslocal apigateway put-gateway-response \
    --rest-api-id $API_ID \
    --response-type DEFAULT_5XX \
    --response-parameters '{"gatewayresponse.header.Access-Control-Allow-Origin": "'\''*'\''"}'

# Helper function to create resources and link to specific lambda
create_route() {
    local PATH_NAME=$1
    local METHOD=$2
    local FN_NAME=$3

    RESOURCE_ID=$(awslocal apigateway create-resource --rest-api-id $API_ID --parent-id $PARENT_ID --path-part $PATH_NAME --query 'id' --output text)

    awslocal apigateway put-method --rest-api-id $API_ID --resource-id $RESOURCE_ID --http-method $METHOD --authorization-type "NONE"
    awslocal apigateway put-integration \
        --rest-api-id $API_ID --resource-id $RESOURCE_ID --http-method $METHOD \
        --type AWS_PROXY --integration-http-method POST \
        --uri arn:aws:apigateway:us-east-1:lambda:path/2015-03-31/functions/arn:aws:lambda:us-east-1:000000000000:function:${FN_NAME}/invocations

    awslocal apigateway put-method --rest-api-id $API_ID --resource-id $RESOURCE_ID --http-method OPTIONS --authorization-type "NONE"

    awslocal apigateway put-integration \
        --rest-api-id $API_ID --resource-id $RESOURCE_ID --http-method OPTIONS \
        --type MOCK --request-templates '{"application/json":"{\"statusCode\": 200}"}'

    # Setup the Response Headers for OPTIONS
    awslocal apigateway put-method-response \
    --rest-api-id $API_ID \
    --resource-id $RESOURCE_ID \
    --http-method OPTIONS \
    --status-code 200 \
    --response-parameters '{
        "method.response.header.Access-Control-Allow-Headers": true,
        "method.response.header.Access-Control-Allow-Methods": true,
        "method.response.header.Access-Control-Allow-Origin": true
    }'


    awslocal apigateway put-integration-response \
    --rest-api-id $API_ID \
    --resource-id $RESOURCE_ID \
    --http-method OPTIONS \
    --status-code 200 \
    --response-parameters '{
        "method.response.header.Access-Control-Allow-Headers": "'\''Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token'\''",
        "method.response.header.Access-Control-Allow-Methods": "'\''GET,OPTIONS,POST'\''",
        "method.response.header.Access-Control-Allow-Origin": "'\''*'\''"
    }'
}

create_route "ingest" "POST" "ingest-handler"
create_route "metadata" "GET" "metadata-handler"
create_route "data" "GET" "data-handler"

awslocal apigateway create-deployment --rest-api-id $API_ID --stage-name prod

echo "--------------------------------------------------------"
echo "API Gateway created! ID: $API_ID"
echo "Base URL: http://localhost:4566/restapis/$API_ID/prod/_user_request_"
echo "--------------------------------------------------------"

echo "VITE_API_BASE=http://localhost:4566/restapis/$API_ID/prod/_user_request_" > /project/frontend/.env.local

echo "--------------------------------------------------------"
echo "API URL INJECTED TO FRONTEND: http://localhost:4566/restapis/$API_ID/prod/_user_request_"
echo "--------------------------------------------------------"
