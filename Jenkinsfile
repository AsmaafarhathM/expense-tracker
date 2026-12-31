pipeline {
    agent any

    tools {
        nodejs 'NodeJS' 
    }

    stages {
        stage('Checkout') {
            steps {
                git branch: 'main', url: 'https://github.com/AsmaafarhathM/expense-tracker.git'
            }
        }

        stage('Check Versions') {
            steps {
                bat 'node -v'
                bat 'npm -v'
            }
        }

        stage('Install Dependencies') {
            steps {
                bat 'npm ci'
            }
        }

        stage('Syntax Check') {
            steps {
                bat 'node --check app.js'
                bat 'powershell -Command "Get-ChildItem -Recurse -Filter *.js -Path controllers,middleware,models,routes,utils,config,public | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit 1 } }"'
            }
        }
    }

    post {
        success {
            echo 'Build succeeded!'
        }
        failure {
            echo 'Build failed — check the console output.'
        }
    }
}